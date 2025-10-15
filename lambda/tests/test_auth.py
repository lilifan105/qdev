"""認証コンテキストのテスト"""
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from common.auth import AuthContext

def test_auth_context_with_valid_claims():
    """有効なクレーム情報でAuthContextをテスト"""
    event = {
        'requestContext': {
            'authorizer': {
                'claims': {
                    'sub': 'user-123',
                    'email': 'test@example.com',
                    'name': 'Test User'
                }
            }
        }
    }
    
    auth = AuthContext(event)
    assert auth.is_authenticated() == True
    assert auth.user_id == 'user-123'
    assert auth.email == 'test@example.com'
    assert auth.name == 'Test User'

def test_auth_context_without_claims():
    """クレーム情報なしでAuthContextをテスト"""
    event = {'requestContext': {}}
    
    auth = AuthContext(event)
    assert auth.is_authenticated() == False
    assert auth.user_id is None
    assert auth.email is None
    assert auth.name == ''

def test_auth_context_partial_claims():
    """部分的なクレーム情報でAuthContextをテスト"""
    event = {
        'requestContext': {
            'authorizer': {
                'claims': {
                    'sub': 'user-456',
                    'email': 'partial@example.com'
                }
            }
        }
    }
    
    auth = AuthContext(event)
    assert auth.is_authenticated() == True
    assert auth.user_id == 'user-456'
    assert auth.email == 'partial@example.com'
    assert auth.name == ''

if __name__ == '__main__':
    test_auth_context_with_valid_claims()
    test_auth_context_without_claims()
    test_auth_context_partial_claims()
    print("All auth tests passed!")
