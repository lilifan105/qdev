"""権限管理モジュール"""
from typing import Dict
from enum import Enum


class Role(Enum):
    """ロール定義"""
    ADMIN = "Admin"
    USER = "User"
    READONLY = "ReadOnly"


class Permission(Enum):
    """権限定義"""
    READ = "read"
    CREATE = "create"
    UPDATE = "update"
    DELETE = "delete"


ROLE_PERMISSIONS = {
    Role.ADMIN: [Permission.READ, Permission.CREATE, Permission.UPDATE, Permission.DELETE],
    Role.USER: [Permission.READ, Permission.CREATE, Permission.UPDATE, Permission.DELETE],
    Role.READONLY: [Permission.READ]
}


def get_user_role(claims: Dict) -> Role:
    """Cognitoクレームからユーザーロールを取得"""
    print(f"DEBUG: claims = {claims}")
    groups = claims.get('cognito:groups', [])
    print(f"DEBUG: groups = {groups}, type = {type(groups)}")
    
    # cognito:groupsが文字列の場合はリストに変換
    if isinstance(groups, str):
        groups = [groups]
    
    if Role.ADMIN.value in groups:
        return Role.ADMIN
    elif Role.READONLY.value in groups:
        return Role.READONLY
    else:
        return Role.USER


def has_permission(role: Role, permission: Permission) -> bool:
    """ロールが指定された権限を持つかチェック"""
    return permission in ROLE_PERMISSIONS.get(role, [])


def check_permission(role: Role, permission: Permission) -> None:
    """権限チェック（権限がない場合は例外を発生）"""
    if not has_permission(role, permission):
        raise PermissionError(f"この操作を実行する権限がありません")


def is_owner(user_id: str, resource: Dict) -> bool:
    """リソースの所有者かどうかをチェック"""
    return resource.get('created_by') == user_id


def check_owner_or_admin(role: Role, user_id: str, resource: Dict) -> None:
    """管理者または所有者かチェック"""
    if role == Role.ADMIN:
        return
    
    if not is_owner(user_id, resource):
        raise PermissionError("このインシデントを編集する権限がありません")
