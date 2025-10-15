import React, { createContext, useContext, useState, useEffect } from 'react';
import { CognitoIdentityProviderClient, InitiateAuthCommand, SignUpCommand, ConfirmSignUpCommand } from "@aws-sdk/client-cognito-identity-provider";
import AuthTokenManager from '../utils/authToken';

export type Role = 'Admin' | 'User' | 'ReadOnly';

interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  confirmSignup: (email: string, code: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const cognitoClient = new CognitoIdentityProviderClient({
    region: process.env.REACT_APP_AWS_REGION || 'ap-northeast-1'
  });

  const getRoleFromToken = (idToken: string): Role => {
    const payload = JSON.parse(atob(idToken.split('.')[1]));
    const groups = payload['cognito:groups'] || [];
    
    if (groups.includes('Admin')) return 'Admin';
    if (groups.includes('ReadOnly')) return 'ReadOnly';
    return 'User';
  };

  useEffect(() => {
    const initAuth = async () => {
      const tokens = AuthTokenManager.getTokens();
      if (tokens && !AuthTokenManager.isTokenExpired()) {
        const payload = JSON.parse(atob(tokens.idToken.split('.')[1]));
        setUser({
          id: payload.sub,
          email: payload.email,
          name: payload.name || '',
          role: getRoleFromToken(tokens.idToken)
        });
      }
      setIsLoading(false);
    };
    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    const command = new InitiateAuthCommand({
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: process.env.REACT_APP_COGNITO_CLIENT_ID!,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password
      }
    });

    const response = await cognitoClient.send(command);
    
    if (response.AuthenticationResult) {
      const tokens = {
        idToken: response.AuthenticationResult.IdToken!,
        accessToken: response.AuthenticationResult.AccessToken!,
        refreshToken: response.AuthenticationResult.RefreshToken!,
        expiresAt: Date.now() + (response.AuthenticationResult.ExpiresIn! * 1000)
      };
      
      AuthTokenManager.saveTokens(tokens);
      
      const payload = JSON.parse(atob(tokens.idToken.split('.')[1]));
      setUser({
        id: payload.sub,
        email: payload.email,
        name: payload.name || '',
        role: getRoleFromToken(tokens.idToken)
      });
    }
  };

  const signup = async (email: string, password: string, name: string) => {
    const command = new SignUpCommand({
      ClientId: process.env.REACT_APP_COGNITO_CLIENT_ID!,
      Username: email,
      Password: password,
      UserAttributes: [
        { Name: 'email', Value: email },
        { Name: 'name', Value: name }
      ]
    });

    await cognitoClient.send(command);
  };

  const confirmSignup = async (email: string, code: string) => {
    const command = new ConfirmSignUpCommand({
      ClientId: process.env.REACT_APP_COGNITO_CLIENT_ID!,
      Username: email,
      ConfirmationCode: code
    });

    await cognitoClient.send(command);
  };

  const logout = () => {
    AuthTokenManager.clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: !!user,
      isLoading,
      login,
      signup,
      confirmSignup,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
