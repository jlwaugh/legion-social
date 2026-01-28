import { memo, useMemo } from 'react';
import { useProfile } from '../hooks/useProfile';
import { useVisibility } from '../hooks/useVisibility';

interface MemberCardProps {
  accountId: string;
  isLegion: boolean;
  isInitiate: boolean;
}

function generateGradient(accountId: string): string {
  const hash = accountId
    .split('')
    .reduce((acc, char) => char.charCodeAt(0) + ((acc << 5) - acc), 0);
  const hue1 = Math.abs(hash % 360);
  const hue2 = Math.abs((hash * 2) % 360);
  return `linear-gradient(135deg, hsl(${hue1}, 70%, 60%), hsl(${hue2}, 70%, 60%))`;
}

export const MemberCard = memo(function MemberCard({
  accountId,
  isLegion,
  isInitiate,
}: MemberCardProps) {
  const { ref: cardRef, isVisible } = useVisibility();

  // Only fetch profile when card becomes visible
  const { profile, isLoading } = useProfile(isVisible ? accountId : null);

  const avatarUrl = profile?.image?.ipfs_cid
    ? `https://ipfs.near.social/ipfs/${profile.image.ipfs_cid}`
    : null;

  const displayName = profile?.name || accountId;
  const description = profile?.description;
  const gradientStyle = useMemo(() => generateGradient(accountId), [accountId]);

  return (
    <div
      ref={cardRef}
      className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow p-6 border border-gray-200"
    >
      <div className="flex items-start gap-4">
        {isLoading ? (
          <div className="w-16 h-16 bg-gray-200 rounded-full animate-pulse" />
        ) : avatarUrl ? (
          <img
            src={avatarUrl}
            alt={displayName}
            className="w-16 h-16 rounded-full object-cover"
          />
        ) : (
          <div
            className="w-16 h-16 rounded-full"
            style={{ background: gradientStyle }}
            title={accountId}
          />
        )}

        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 truncate">
            {displayName}
          </h3>
          <p className="text-sm text-gray-500 truncate">{accountId}</p>

          <div className="flex gap-2 mt-2">
            {isLegion && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                Legion
              </span>
            )}
            {isInitiate && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                Initiate
              </span>
            )}
          </div>

          {description && (
            <p className="text-sm text-gray-600 mt-2 line-clamp-2">
              {description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
});
