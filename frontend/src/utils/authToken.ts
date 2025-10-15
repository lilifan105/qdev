interface TokenSet {
  idToken: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

class AuthTokenManager {
  private static readonly STORAGE_KEY = 'auth_tokens';
  private static readonly REFRESH_THRESHOLD = 5 * 60 * 1000;

  static saveTokens(tokens: TokenSet): void {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(tokens));
  }

  static getTokens(): TokenSet | null {
    const data = localStorage.getItem(this.STORAGE_KEY);
    return data ? JSON.parse(data) : null;
  }

  static clearTokens(): void {
    localStorage.removeItem(this.STORAGE_KEY);
  }

  static getIdToken(): string | null {
    const tokens = this.getTokens();
    return tokens?.idToken || null;
  }

  static isTokenExpired(): boolean {
    const tokens = this.getTokens();
    if (!tokens) return true;
    return Date.now() >= tokens.expiresAt;
  }

  static shouldRefresh(): boolean {
    const tokens = this.getTokens();
    if (!tokens) return false;
    return Date.now() >= (tokens.expiresAt - this.REFRESH_THRESHOLD);
  }
}

export default AuthTokenManager;
