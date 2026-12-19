import tempfile
import unittest
from fastapi.testclient import TestClient
from backend import api

class Backend(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        api.DB=self.tmp.name+'/runs.sqlite'
        self.c=TestClient(api.app)
        self.h={'X-Workspace':'a'*64}
        self.data=dict(outages=['grid','plant','bridge'],budget=3,chance=60,seed=42)
    def post(self,endpoint,**changes):
        return self.c.post('/api/'+endpoint,json={**self.data,**changes},headers=self.h)
    def test_live(self):
        expected=self.post('analysis').json()['result']
        self.assertEqual(self.post('simulate').json(),expected['simulation'])
        with self.c.websocket_connect('/api/live') as ws:
            ws.send_json(dict(key='a'*64,config=self.data))
            for n in range(100,1001,100):
                self.assertEqual(ws.receive_json(),dict(progress=n))
            self.assertEqual(ws.receive_json()['result'],expected)
        self.assertTrue(self.post('report').content.startswith(b'%PDF'))
    def test_history(self):
        self.post('analysis')
        c=TestClient(api.app)
        self.assertEqual(len(c.get('/api/history',headers=self.h).json()),1)
        self.assertEqual(c.get('/api/history',headers={'X-Workspace':'b'*64}).json(),[])
        self.assertEqual(c.delete('/api/history',headers=self.h).json(),[])
    def test_validation(self):
        self.assertEqual(self.c.get('/api/history').status_code,401)
        self.assertEqual(self.post('analysis',budget=-1).status_code,422)
        self.assertEqual(self.post('analysis',outages=['grid','grid']).status_code,422)
        self.assertIn('hospital',self.c.get('/api/graph').json()['downstream']['grid'])
        self.assertTrue(self.c.get('/api/health').json()['ok'])
