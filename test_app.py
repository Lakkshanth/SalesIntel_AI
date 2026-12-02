import os
import unittest
from unittest.mock import patch

from graph import run_research
from guardrails import safe_url, valid_company
from fastapi.testclient import TestClient
from main import app


class GuardrailTests(unittest.TestCase):
    def test_valid_company_normalizes_input(self):
        self.assertEqual(valid_company('  Example Labs  '), 'Example Labs')

    def test_valid_company_rejects_empty_or_invalid_input(self):
        with self.assertRaises(ValueError):
            valid_company(' ')
        with self.assertRaises(ValueError):
            valid_company('Example<script>')

    def test_safe_url_rejects_insecure_and_local_hosts(self):
        self.assertFalse(safe_url('http://example.com'))
        self.assertFalse(safe_url('https://localhost'))
        self.assertFalse(safe_url('https://127.0.0.1'))
        self.assertTrue(safe_url('https://example.com'))


class DemoResearchTests(unittest.TestCase):
    def test_demo_research_returns_complete_shape(self):
        result = run_research('Example Labs', demo=True)
        self.assertEqual(result['status'], 'success')
        self.assertEqual(set(result['completed']), {'web', 'company', 'people', 'writer'})
        self.assertTrue(result['report'])
        self.assertTrue(result['evidence'])


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_homepage_and_demo_health(self):
        with patch.dict(os.environ, {'DEMO_MODE': 'true'}):
            page = self.client.get('/')
            health = self.client.get('/health')
        self.assertEqual(page.status_code, 200)
        self.assertIn('Walk into every', page.text)
        self.assertEqual(health.json(), {'status': 'ok', 'demo': True})

    def test_research_endpoint_returns_demo_brief(self):
        with patch.dict(os.environ, {'DEMO_MODE': 'true'}):
            response = self.client.post('/research', json={'company_name': 'Example Labs'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['company'], 'Example Labs')
        self.assertEqual(response.json()['status'], 'success')

    def test_research_endpoint_rejects_invalid_company(self):
        with patch.dict(os.environ, {'DEMO_MODE': 'true'}):
            response = self.client.post('/research', json={'company_name': 'x<script>'})
        self.assertEqual(response.status_code, 422)


if __name__ == '__main__':
    unittest.main()
