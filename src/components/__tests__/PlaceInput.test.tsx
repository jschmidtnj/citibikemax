// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { PlaceInput } from '../PlaceInput';
import { NYC_PRESETS } from '../../lib/geocoding';

afterEach(cleanup);

describe('PlaceInput', () => {
  it('renders badge and value, and clears when clicking Clear button', async () => {
    const onSelect = vi.fn();
    render(() => (
      <PlaceInput
        badge="A"
        badgeColor="bg-emerald-400"
        placeholder="Origin"
        value={NYC_PRESETS[0]}
        pickingOnMap={false}
        onSelect={onSelect}
        onToggleMapPick={vi.fn()}
      />
    ));

    expect(screen.getByText('A')).toBeTruthy();
    const input = screen.getByPlaceholderText('Origin') as HTMLInputElement;
    expect(input.value).toBe(NYC_PRESETS[0].label);

    await fireEvent.click(screen.getByTitle('Clear'));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('opens preset list on focus and selects a preset on mouseDown', async () => {
    const onSelect = vi.fn();
    render(() => (
      <PlaceInput
        badge="B"
        badgeColor="bg-rose-400"
        placeholder="Destination"
        value={null}
        pickingOnMap={false}
        onSelect={onSelect}
        onToggleMapPick={vi.fn()}
      />
    ));

    const input = screen.getByPlaceholderText('Destination');
    await fireEvent.focus(input);

    const presetBtn = screen.getByText('Union Square');
    await fireEvent.mouseDown(presetBtn);

    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ label: 'Union Square' })
    );
  });

  it('toggles map-picking mode when clicking crosshair button', async () => {
    const onToggle = vi.fn();
    render(() => (
      <PlaceInput
        badge="A"
        badgeColor="bg-emerald-400"
        placeholder="Origin"
        value={null}
        pickingOnMap={false}
        onSelect={vi.fn()}
        onToggleMapPick={onToggle}
      />
    ));

    await fireEvent.click(screen.getByTitle('Pick A on map'));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
