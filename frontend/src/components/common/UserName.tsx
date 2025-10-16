import { useState, useEffect } from 'react';
import { searchUsers } from '../../api/users';

interface UserNameProps {
  userId: string;
}

const UserName: React.FC<UserNameProps> = ({ userId }) => {
  const [name, setName] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchUserName = async () => {
      try {
        setLoading(true);
        const response = await searchUsers('');
        const users = response.data.data.users;
        const user = users.find((u: any) => u.id === userId || u.name === userId);
        if (user) {
          setName(user.name);
        } else {
          setName(userId);
        }
      } catch (err) {
        console.error('Failed to fetch user name', err);
        setName(userId);
      } finally {
        setLoading(false);
      }
    };

    if (userId) {
      fetchUserName();
    }
  }, [userId]);

  if (loading) return <>...</>;
  return <>{name}</>;
};

export default UserName;
