'use client';

interface UserAvatarProps {
  userId?: string;
  userName?: string;
  image?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function UserAvatar({ userId, userName, image, size = 'md' }: UserAvatarProps) {
  const sizeClasses = {
    sm: 'w-6 h-6 text-xs',
    md: 'w-8 h-8 text-sm',
    lg: 'w-12 h-12 text-base',
  };

  const initials = userName
    ? userName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : userId?.slice(0, 2).toUpperCase() || '??';

  if (image) {
    return (
      <img
        src={image}
        alt={userName || userId}
        className={`rounded-full ${sizeClasses[size]}`}
      />
    );
  }

  return (
    <div
      className={`rounded-full bg-blue-500 text-white flex items-center justify-center font-semibold ${sizeClasses[size]}`}
      title={userName || userId}
    >
      {initials}
    </div>
  );
}

