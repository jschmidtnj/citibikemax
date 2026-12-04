// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { CalibrationDrawer } from '../CalibrationDrawer';
import { DEFAULT_CALIBRATION } from '../../lib/estimator';

afterEach(cleanup);

describe('CalibrationDrawer', () => {
  it('renders calibration sliders and resets defaults', async () => {
    const onUpdateConfig = vi.fn();
    const onClearOverrides = vi.fn();

    render(() => (
      <CalibrationDrawer
        open={true}
        config={{ ...DEFAULT_CALIBRATION, pickupThreshold: 0.88 }}
        observations={[]}
        overrideCount={2}
        historyDepthMin={12}
        onClose={vi.fn()}
        onUpdateConfig={onUpdateConfig}
        onClearOverrides={onClearOverrides}
        onClearObservations={vi.fn()}
      />
    ));

    expect(screen.getByText('Points Estimator Calibration')).toBeTruthy();
    expect(screen.getByText('≥ 88%')).toBeTruthy();
    expect(screen.getByText('Logged App Sightings (0)')).toBeTruthy();

    await fireEvent.click(screen.getByText('Reset Defaults'));
    expect(onUpdateConfig).toHaveBeenCalledWith(DEFAULT_CALIBRATION);

    await fireEvent.click(screen.getByText('Clear 2 Station Overrides'));
    expect(onClearOverrides).toHaveBeenCalledTimes(1);
  });

  it('displays logged sightings and Export CSV button when observations exist', () => {
    render(() => (
      <CalibrationDrawer
        open={true}
        config={DEFAULT_CALIBRATION}
        observations={[
          {
            id: 'obs-1',
            stationId: 'st-1',
            stationName: 'Broadway & W 24 St',
            timestamp: Date.now(),
            actualType: 'pickup',
            actualPoints: 4,
            estimatedType: 'pickup',
            estimatedPoints: 3,
            fillRatio: 0.9,
            neighborFillRatio: 0.85,
            velocityPer15m: 2,
            capacity: 35,
            hourOfDay: 17,
            isWeekday: true,
          },
        ]}
        overrideCount={0}
        historyDepthMin={5}
        onClose={vi.fn()}
        onUpdateConfig={vi.fn()}
        onClearOverrides={vi.fn()}
        onClearObservations={vi.fn()}
      />
    ));

    expect(screen.getByText('Logged App Sightings (1)')).toBeTruthy();
    expect(screen.getByText('Broadway & W 24 St')).toBeTruthy();
    expect(screen.getByText('Export CSV')).toBeTruthy();
  });
});
