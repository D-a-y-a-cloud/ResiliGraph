"""Local FastAPI adapter. Node executes the same model as the hosted worker."""
import asyncio
import json
import os
import re
import sqlite3
import subprocess
import time
import uuid
from contextlib import closing
from pathlib import Path
import networkx as nx
from fastapi import FastAPI, Header, HTTPException, Response, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator, ValidationError

ROOT = Path(__file__).resolve().parents[1]
ENGINE = ROOT / 'backend' / 'engine.mjs'
DB = os.getenv('RESILIGRAPH_DB', str(ROOT / 'runs.sqlite'))
CITY = json.loads(subprocess.check_output(['node', ENGINE], input=b'{"mode":"city"}', timeout=10))
G = nx.DiGraph()
G.add_nodes_from(n['id'] for n in CITY)
G.add_edges_from((p['id'], n['id']) for n in CITY for group in n['deps'] for p in group['providers'])
app = FastAPI(title='ResiliGraph', version='5.0')
slots = asyncio.Semaphore(4)

class Run(BaseModel):
    outages: list[str] = Field(max_length=15)
    chance: int = Field(strict=True, ge=0, le=100)
    seed: int = Field(strict=True, ge=0, le=4294967295)
    budget: int = Field(strict=True, ge=0, le=20)

    @field_validator('outages')
    @classmethod
    def check_ids(cls, v):
        if len(set(v)) != len(v) or not set(v).issubset(G.nodes):
            raise ValueError('Supply unique facility IDs from /api/graph')
        return v

def owner(key):
    if not isinstance(key, str) or not re.fullmatch('[0-9a-f]{64}', key):
        raise HTTPException(401, 'Workspace key required')
    return key

def storage(key, action, result=None):
    with closing(sqlite3.connect(DB,timeout=4)) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS runs(owner TEXT,id TEXT,created INTEGER,data TEXT,PRIMARY KEY(owner,id))')
        if action == 'save':
            data = dict(config=result['config'], mean=result['mean'], end=result['exact']['end'])
            db.execute('INSERT INTO runs VALUES (?,?,?,?)', (key, uuid.uuid4().hex, time.time_ns()//1000000, json.dumps(data)))
            db.execute('DELETE FROM runs WHERE owner=? AND id IN (SELECT id FROM runs WHERE owner=? ORDER BY created DESC,id DESC LIMIT -1 OFFSET 20)',(key,key))
        if action == 'delete':
            db.execute('DELETE FROM runs WHERE owner=?',(key,))
        return [dict(created=t, **json.loads(d)) for t,d in db.execute('SELECT created,data FROM runs WHERE owner=? ORDER BY created DESC,id DESC LIMIT 20',(key,))]

async def run(mode, config, key, ws=None):
    owner(key)
    async with slots:
        proc = await asyncio.create_subprocess_exec('node',str(ENGINE),stdin=-1,stdout=-1,limit=262144)
        try:
            async with asyncio.timeout(15):
                proc.stdin.write(json.dumps(dict(mode=mode,config=config.model_dump())).encode())
                proc.stdin.close()
                if mode == 'report':
                    pdf = await proc.stdout.read()
                    if await proc.wait() or not pdf.startswith(b'%PDF'):
                        raise HTTPException(500,'Report failed')
                    return Response(pdf,media_type='application/pdf',headers={'Content-Disposition':'attachment; filename="ResiliGraph.pdf"'})
                async for raw in proc.stdout:
                    item = json.loads(raw)
                    if 'progress' in item:
                        if ws:
                            await ws.send_json(item)
                    elif mode == 'simulate':
                        return item
                    else:
                        await asyncio.to_thread(storage,key,'save',item['result'])
                        return item
                raise HTTPException(500,'Simulation failed')
        finally:
            if proc.returncode is None:
                try:
                    await asyncio.wait_for(proc.wait(),1)
                except TimeoutError:
                    proc.kill()
                    await proc.wait()

@app.get('/api/health')
def health():
    storage('', 'read')
    return dict(ok=True,storage='SQLite',transport='websocket',version=5)

@app.get('/api/graph')
def graph():
    return dict(edges=list(G.edges),downstream={n:sorted(nx.descendants(G,n)) for n in G},
                cycles=[sorted(s) for s in nx.strongly_connected_components(G) if len(s)>1])

@app.get('/api/history')
def history(x_workspace: str = Header('')):
    return storage(owner(x_workspace),'read')

@app.delete('/api/history')
def clear(x_workspace: str = Header('')):
    return storage(owner(x_workspace),'delete')

@app.post('/api/simulate')
async def simulate(config: Run,x_workspace: str = Header('')):
    return await run('simulate',config,x_workspace)

@app.post('/api/analysis')
async def analyze(config: Run,x_workspace: str = Header('')):
    return await run('analysis',config,x_workspace)

@app.post('/api/report')
async def report(config: Run,x_workspace: str = Header('')):
    return await run('report',config,x_workspace)

@app.websocket('/api/live')
async def live(ws: WebSocket):
    await ws.accept()
    try:
        msg = await asyncio.wait_for(ws.receive_json(),8)
        if not isinstance(msg,dict):
            raise ValueError()
        await ws.send_json(await run('analysis',Run.model_validate(msg.get('config')),msg.get('key'),ws))
        await ws.close()
    except WebSocketDisconnect:
        return
    except (ValidationError,ValueError,TimeoutError,HTTPException):
        await ws.close(code=1008)

app.mount('/',StaticFiles(directory=ROOT/'web',html=True),name='web')
