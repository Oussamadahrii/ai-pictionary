import { Capacitor } from '@capacitor/core';
import { Haptics, NotificationType } from '@capacitor/haptics';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { celebrate } from './haptics';

// vi.mock remplace les modules Capacitor par des doublures : on teste notre logique, pas le plugin.
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: vi.fn() } }));
vi.mock('@capacitor/haptics', () => ({
  Haptics: { notification: vi.fn() },
  NotificationType: { Success: 'SUCCESS' },
}));

describe('celebrate', () => {
  beforeEach(() => vi.clearAllMocks());

  it("vibre dans l'app mobile", async () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);

    await celebrate();

    expect(Haptics.notification).toHaveBeenCalledWith({ type: NotificationType.Success });
  });

  it('ne vibre pas sur le web', async () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(false);

    await celebrate();

    expect(Haptics.notification).not.toHaveBeenCalled();
  });

  it("n'échoue pas sur un appareil sans vibreur", async () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
    vi.mocked(Haptics.notification).mockRejectedValue(new Error('Not available'));

    await expect(celebrate()).resolves.toBeUndefined();
  });
});
