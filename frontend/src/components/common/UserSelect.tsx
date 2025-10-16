import React, { useState, useEffect, useRef } from 'react';
import { searchUsers } from '../../api/users';

interface User {
  id: string;
  name: string;
  email: string;
}

interface UserSelectProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

const UserSelect: React.FC<UserSelectProps> = ({ value, onChange, error }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [query, setQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (value && !selectedUser) {
      fetchUsers(value);
    }
  }, [value]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const fetchUsers = async (search: string) => {
    try {
      setLoading(true);
      const response = await searchUsers(search);
      const userList = response.data.data.users;
      setUsers(userList);
      if (value && !selectedUser) {
        const found = userList.find((u: User) => u.id === value || u.name === value);
        if (found) {
          setSelectedUser(found);
          if (found.id !== value) {
            onChange(found.id);
          }
        }
      }
    } catch (err) {
      console.error('Failed to fetch users', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (user: User) => {
    setSelectedUser(user);
    setQuery('');
    onChange(user.id);
    setShowDropdown(false);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <input
        type="text"
        value={selectedUser ? selectedUser.name : query}
        onChange={(e) => {
          setQuery(e.target.value);
          setSelectedUser(null);
          setShowDropdown(true);
        }}
        onFocus={() => setShowDropdown(true)}
        placeholder="担当者名を入力または選択"
        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
          error ? 'border-red-500' : 'border-gray-300'
        }`}
      />
      {showDropdown && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {loading ? (
            <div className="px-4 py-2 text-gray-500">読み込み中...</div>
          ) : users.length === 0 ? (
            <div className="px-4 py-2 text-gray-500">ユーザーが見つかりません</div>
          ) : (
            users.map((user) => (
              <div
                key={user.id}
                onClick={() => handleSelect(user)}
                className="px-4 py-2 hover:bg-blue-50 cursor-pointer"
              >
                <div className="font-medium">{user.name}</div>
                <div className="text-sm text-gray-500">{user.email}</div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default UserSelect;
