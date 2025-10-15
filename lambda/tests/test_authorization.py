"""権限管理モジュールのテスト"""
import pytest
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'common'))

from authorization import (
    get_user_role, has_permission, check_permission,
    is_owner, check_owner_or_admin,
    Role, Permission
)


class TestGetUserRole:
    """get_user_role関数のテスト"""
    
    def test_admin_role(self):
        claims = {'cognito:groups': ['Admin']}
        assert get_user_role(claims) == Role.ADMIN
    
    def test_user_role(self):
        claims = {'cognito:groups': ['User']}
        assert get_user_role(claims) == Role.USER
    
    def test_readonly_role(self):
        claims = {'cognito:groups': ['ReadOnly']}
        assert get_user_role(claims) == Role.READONLY
    
    def test_default_role(self):
        claims = {}
        assert get_user_role(claims) == Role.USER
    
    def test_multiple_groups_admin_priority(self):
        claims = {'cognito:groups': ['Admin', 'User']}
        assert get_user_role(claims) == Role.ADMIN


class TestHasPermission:
    """has_permission関数のテスト"""
    
    def test_admin_has_all_permissions(self):
        assert has_permission(Role.ADMIN, Permission.READ) == True
        assert has_permission(Role.ADMIN, Permission.CREATE) == True
        assert has_permission(Role.ADMIN, Permission.UPDATE) == True
        assert has_permission(Role.ADMIN, Permission.DELETE) == True
    
    def test_user_has_crud_permissions(self):
        assert has_permission(Role.USER, Permission.READ) == True
        assert has_permission(Role.USER, Permission.CREATE) == True
        assert has_permission(Role.USER, Permission.UPDATE) == True
        assert has_permission(Role.USER, Permission.DELETE) == True
    
    def test_readonly_has_only_read(self):
        assert has_permission(Role.READONLY, Permission.READ) == True
        assert has_permission(Role.READONLY, Permission.CREATE) == False
        assert has_permission(Role.READONLY, Permission.UPDATE) == False
        assert has_permission(Role.READONLY, Permission.DELETE) == False


class TestCheckPermission:
    """check_permission関数のテスト"""
    
    def test_admin_create_success(self):
        check_permission(Role.ADMIN, Permission.CREATE)
    
    def test_user_create_success(self):
        check_permission(Role.USER, Permission.CREATE)
    
    def test_readonly_create_failure(self):
        with pytest.raises(PermissionError):
            check_permission(Role.READONLY, Permission.CREATE)
    
    def test_readonly_update_failure(self):
        with pytest.raises(PermissionError):
            check_permission(Role.READONLY, Permission.UPDATE)


class TestIsOwner:
    """is_owner関数のテスト"""
    
    def test_is_owner_true(self):
        resource = {'created_by': 'user-123'}
        assert is_owner('user-123', resource) == True
    
    def test_is_owner_false(self):
        resource = {'created_by': 'user-123'}
        assert is_owner('user-456', resource) == False
    
    def test_is_owner_no_created_by(self):
        resource = {}
        assert is_owner('user-123', resource) == False


class TestCheckOwnerOrAdmin:
    """check_owner_or_admin関数のテスト"""
    
    def test_admin_can_access_any_resource(self):
        resource = {'created_by': 'user-123'}
        check_owner_or_admin(Role.ADMIN, 'user-456', resource)
    
    def test_owner_can_access_own_resource(self):
        resource = {'created_by': 'user-123'}
        check_owner_or_admin(Role.USER, 'user-123', resource)
    
    def test_non_owner_cannot_access(self):
        resource = {'created_by': 'user-123'}
        with pytest.raises(PermissionError):
            check_owner_or_admin(Role.USER, 'user-456', resource)
    
    def test_readonly_owner_can_pass_ownership_check(self):
        # ReadOnlyは所有者チェックはパスするが、権限チェックで弾かれる
        resource = {'created_by': 'user-123'}
        check_owner_or_admin(Role.READONLY, 'user-123', resource)
