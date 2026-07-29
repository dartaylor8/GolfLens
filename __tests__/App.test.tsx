/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import App from '../App';

const recognizeMock = TextRecognition.recognize as jest.Mock;

async function renderApp() {
  let renderer: ReactTestRenderer.ReactTestRenderer;

  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });

  return renderer!;
}

async function pressButton(
  renderer: ReactTestRenderer.ReactTestRenderer,
  accessibilityLabel: string,
) {
  const button = renderer.root
    .findAllByProps({ accessibilityLabel })
    .find(node => typeof node.props.onPress === 'function');

  if (!button) {
    throw new Error(`No pressable found for "${accessibilityLabel}"`);
  }

  await ReactTestRenderer.act(async () => {
    button.props.onPress();
  });
}

beforeEach(() => {
  recognizeMock.mockClear();
});

test('renders correctly', async () => {
  await renderApp();
});

test('shows live scan status copy', async () => {
  const renderer = await renderApp();

  expect(
    renderer.root.findByProps({ children: 'Point camera at scorecard' }),
  ).toBeTruthy();
});

test('shows capture and reset buttons', async () => {
  const renderer = await renderApp();

  expect(renderer.root.findByProps({ children: 'Capture' })).toBeTruthy();
  expect(renderer.root.findByProps({ children: 'Reset' })).toBeTruthy();
});

test('capturing renders an editable row per detected player', async () => {
  const renderer = await renderApp();

  await pressButton(renderer, 'Capture scorecard');

  expect(recognizeMock).toHaveBeenCalledTimes(1);
  expect(
    renderer.root.findByProps({ children: 'Score captured' }),
  ).toBeTruthy();
  expect(renderer.root.findByProps({ children: 'Darius' })).toBeTruthy();
  expect(renderer.root.findByProps({ children: 'Dad' })).toBeTruthy();

  const holeInputs = renderer.root.findAllByProps({
    accessibilityLabel: 'Hole 1 score for Darius',
  });
  expect(holeInputs.length).toBeGreaterThan(0);
  expect(holeInputs[0].props.value).toBe('4');

  // Darius: 4 4 5 5 4 3 4 5 4, Dad: 5 4 6 4 5 3 5 6 4.
  expect(renderer.root.findByProps({ children: 38 })).toBeTruthy();
  expect(renderer.root.findByProps({ children: 42 })).toBeTruthy();
});

test('editing a hole updates that row total only', async () => {
  const renderer = await renderApp();

  await pressButton(renderer, 'Capture scorecard');

  const input = renderer.root
    .findAllByProps({ accessibilityLabel: 'Hole 1 score for Darius' })
    .find(node => typeof node.props.onChangeText === 'function');

  await ReactTestRenderer.act(async () => {
    input!.props.onChangeText('7');
  });

  expect(renderer.root.findByProps({ children: 41 })).toBeTruthy();
  expect(renderer.root.findByProps({ children: 42 })).toBeTruthy();
});

test('reset clears captured rows', async () => {
  const renderer = await renderApp();

  await pressButton(renderer, 'Capture scorecard');
  await pressButton(renderer, 'Reset scorecard');

  expect(
    renderer.root.findByProps({ children: 'Capture to scan the scorecard.' }),
  ).toBeTruthy();
  expect(
    renderer.root.findByProps({ children: 'Point camera at scorecard' }),
  ).toBeTruthy();
});

test('surfaces a friendly message when recognition fails', async () => {
  const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  recognizeMock.mockRejectedValueOnce(new Error('native ocr exploded'));

  const renderer = await renderApp();
  await pressButton(renderer, 'Capture scorecard');

  expect(
    renderer.root.findByProps({
      children: 'Could not read that capture. Try again.',
    }),
  ).toBeTruthy();
  expect(
    renderer.root.findAllByProps({ children: 'native ocr exploded' }),
  ).toHaveLength(0);

  warnSpy.mockRestore();
});

test('marks an incomplete row as needing review', async () => {
  const tokens = ['Lee', '4', '4', '5'];
  recognizeMock.mockResolvedValueOnce({
    blocks: [
      {
        lines: [
          {
            elements: tokens.map((token, index) => ({
              frame: { height: 18, left: 12 + index * 34, top: 20, width: 24 },
              text: token,
            })),
            frame: { height: 24, left: 10, top: 20, width: 420 },
            text: tokens.join(' '),
          },
        ],
      },
    ],
  });

  const renderer = await renderApp();
  await pressButton(renderer, 'Capture scorecard');

  expect(
    renderer.root.findAllByProps({ accessibilityLabel: 'Lee, needs review' })
      .length,
  ).toBeGreaterThan(0);

  const emptyHole = renderer.root
    .findAllByProps({ accessibilityLabel: 'Hole 9 score for Lee' })
    .find(node => typeof node.props.onChangeText === 'function');
  expect(emptyHole!.props.value).toBe('');
});

test('warns when no player rows are detected', async () => {
  recognizeMock.mockResolvedValueOnce({ blocks: [] });

  const renderer = await renderApp();
  await pressButton(renderer, 'Capture scorecard');

  expect(
    renderer.root.findByProps({
      children:
        'No player rows detected yet. Move closer and align the score rows.',
    }),
  ).toBeTruthy();
});
