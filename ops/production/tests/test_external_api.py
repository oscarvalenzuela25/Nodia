import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch


spec = importlib.util.spec_from_file_location(
    'external_api', Path(__file__).resolve().parents[1] / 'check-external-api.py')
checker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(checker)


class AuthOriginSmokeTests(unittest.TestCase):
    def fixture(self, method, path, headers, data=None):
        origin = headers['Origin']
        authorized = origin in self.allowed_origins
        cors = {'access-control-allow-credentials': 'true'}
        if authorized:
            cors['access-control-allow-origin'] = origin
        if method == 'OPTIONS' and path == '/api/v1/auth/login':
            self.assertEqual(headers['Access-Control-Request-Method'], 'POST')
            self.assertEqual(headers['Access-Control-Request-Headers'], 'authorization,content-type')
            return 204, {
                **cors,
                'access-control-allow-methods': 'GET,POST,DELETE',
                'access-control-allow-headers': 'Authorization, Content-Type',
            }, b''
        self.assertEqual((method, path, headers.get('Content-Type'), data),
                         ('POST', '/api/v1/auth/refresh', 'application/json', '{}'))
        self.assertNotIn('Cookie', headers)
        if authorized:
            return 401, cors, b'{"message":"auth:session_expired"}'
        return 403, cors, b'{"message":"auth:invalid_origin"}'

    def setUp(self):
        self.allowed_origins = {'https://nodia-tools.cv', 'https://nodia-1ge.pages.dev'}
        self.enterContext(patch.object(checker, 'request', side_effect=self.fixture))

    def test_requires_login_and_refresh_from_both_portals(self):
        self.assertEqual(checker.verify_auth_origins(), {
            origin: {'login_preflight_http': 204, 'anonymous_refresh_http': 401}
            for origin in self.allowed_origins
        })

    def test_rejects_live_incident_case_where_only_pages_is_allowed(self):
        self.allowed_origins.remove('https://nodia-tools.cv')
        with self.assertRaisesRegex(RuntimeError, r'Login preflight: .*https://nodia-tools\.cv'):
            checker.verify_auth_origins()

    def test_rejects_authorization_extended_to_db_subdomain(self):
        self.allowed_origins.add('https://db.nodia-tools.cv')
        with self.assertRaisesRegex(RuntimeError, r'Unexpected CORS access.*db\.nodia-tools\.cv'):
            checker.verify_auth_origins()


if __name__ == '__main__':
    unittest.main()
