// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import type { Station } from '../../types';
import { StationCard } from '../StationCard';

afterEach(cleanup);

const mockStation: Station = {
  id: 'st-42',
  name: 'W 14 St & 6 Ave',
  lat: 40.737,
  lng: -73.996,
  capacity: 40,
  bikesAvailable: 34,
  ebikesAvailable: 8,
  classicBikesAvailable: 26,
  docksAvailable: 6,
  isRenting: true,
  isReturning: true,
  lastReported: 1700000000,
  fillRatio: 0.85,
  neighborFillRatio: 0.8,
  velocityPer15m: 2.5,
  estimate: {
    type: 'pickup',
    points: 4,
    confidence: 0.84,
    reason: '85% full • area 80%',
  },
};

describe('StationCard', () => {
  it('renders nothing when station is null', () => {
    const { container } = render(() => (
      <StationCard
        station={null}
        onClose={vi.fn()}
        onSetOrigin={vi.fn()}
        onSetDestination={vi.fn()}
        onSaveOverride={vi.fn()}
        onClearOverride={vi.fn()}
      />
    ));
    expect(container.textContent).toBe('');
  });

  it('displays station availability, estimate badge, and triggers origin/dest actions', async () => {
    const onSetOrigin = vi.fn();
    const onSetDestination = vi.fn();

    render(() => (
      <StationCard
        station={mockStation}
        onClose={vi.fn()}
        onSetOrigin={onSetOrigin}
        onSetDestination={onSetDestination}
        onSaveOverride={vi.fn()}
        onClearOverride={vi.fn()}
      />
    ));

    expect(screen.getByText('W 14 St & 6 Ave')).toBeTruthy();
    expect(screen.getByText('Pickup +4 pts')).toBeTruthy();
    expect(screen.getByText('26')).toBeTruthy(); // classic
    expect(screen.getByText('8')).toBeTruthy(); // e-bikes
    expect(screen.getByText('6')).toBeTruthy(); // docks

    await fireEvent.click(screen.getByText('Set as Origin'));
    expect(onSetOrigin).toHaveBeenCalledWith(mockStation);

    await fireEvent.click(screen.getByText('Set as Dest'));
    expect(onSetDestination).toHaveBeenCalledWith(mockStation);
  });

  it('allows overriding actual app points and logging a sighting', async () => {
    const onSaveOverride = vi.fn();

    render(() => (
      <StationCard
        station={mockStation}
        onClose={vi.fn()}
        onSetOrigin={vi.fn()}
        onSetDestination={vi.fn()}
        onSaveOverride={onSaveOverride}
        onClearOverride={vi.fn()}
      />
    ));

    await fireEvent.click(screen.getByText('Log / Override Actual App Points'));
    await fireEvent.click(screen.getByText('dropoff'));
    await fireEvent.click(screen.getByText('+6'));
    await fireEvent.click(screen.getByText('Apply'));

    expect(onSaveOverride).toHaveBeenCalledWith(mockStation, 'dropoff', 6, true);
  });
});
