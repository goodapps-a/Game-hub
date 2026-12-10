import type { GameId } from '../../types/platform';

export interface PlayWithFriendsEligibility {
  readonly requiredPlayers: number;
  readonly groupsEnabled: boolean;
  readonly individualFriendsEnabled: boolean;
  readonly individualDisabledReason: string | null;
}

export function getPlayWithFriendsEligibility(
  gameId: GameId
): PlayWithFriendsEligibility {
  if (gameId === 'hokm' || gameId === 'ludo') {
    return {
      requiredPlayers: 4,
      groupsEnabled: true,
      individualFriendsEnabled: false,
      individualDisabledReason:
        'حکم بازی ۴ نفره است و دعوت مستقیم فقط برای گروه‌ها فعال است.',
    };
  }
  return {
    requiredPlayers: 2,
    groupsEnabled: true,
    individualFriendsEnabled: true,
    individualDisabledReason: null,
  };
}
