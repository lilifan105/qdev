"""認証コンテキストモジュール"""
from typing import Dict, Optional

class AuthContext:
    """認証コンテキストクラス"""
    
    def __init__(self, event: Dict):
        self.event = event
        self._claims = None
    
    @property
    def claims(self) -> Optional[Dict]:
        """Cognitoクレーム情報を取得"""
        if self._claims is None:
            try:
                self._claims = self.event['requestContext']['authorizer']['claims']
            except KeyError:
                print(f"DEBUG: requestContext not found. Event keys: {self.event.keys()}")
                if 'requestContext' in self.event:
                    print(f"DEBUG: requestContext keys: {self.event['requestContext'].keys()}")
                self._claims = {}
        return self._claims
    
    @property
    def user_id(self) -> Optional[str]:
        """ユーザーID (Cognito sub) を取得"""
        return self.claims.get('sub')
    
    @property
    def email(self) -> Optional[str]:
        """メールアドレスを取得"""
        return self.claims.get('email')
    
    @property
    def name(self) -> Optional[str]:
        """ユーザー名を取得"""
        return self.claims.get('name', '')
    
    def is_authenticated(self) -> bool:
        """認証済みかどうかを判定"""
        return self.user_id is not None
