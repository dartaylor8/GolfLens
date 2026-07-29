/* global jest */

// Mirrors the spatial payload ML Kit returns: every line carries a frame and
// per-word elements, which is what the scorecard parser groups into rows.
function mockRecognizedLine(top, tokens) {
  return {
    elements: tokens.map((token, index) => ({
      frame: {
        height: 18,
        left: 12 + index * 34,
        top,
        width: Math.max(18, token.length * 8),
      },
      text: token,
    })),
    frame: { height: 24, left: 10, top, width: 420 },
    text: tokens.join(' '),
  };
}

const MOCK_RECOGNIZED_LINES = [
  mockRecognizedLine(10, ['Hole', '1', '2', '3', '4', '5', '6', '7', '8', '9']),
  mockRecognizedLine(50, ['Par', '4', '3', '5', '4', '4', '3', '4', '5', '4']),
  mockRecognizedLine(90, [
    'Yards',
    '388',
    '154',
    '522',
    '410',
    '401',
    '171',
    '395',
    '530',
    '418',
  ]),
  mockRecognizedLine(130, [
    'Darius',
    '4',
    '4',
    '5',
    '5',
    '4',
    '3',
    '4',
    '5',
    '4',
  ]),
  mockRecognizedLine(170, ['Dad', '5', '4', '6', '4', '5', '3', '5', '6', '4']),
];

const MOCK_RECOGNIZED_TEXT = MOCK_RECOGNIZED_LINES.map(
  line => line.text,
).join('\n');

global.__GOLF_LENS_MOCK_RECOGNITION__ = {
  blocks: [{ lines: MOCK_RECOGNIZED_LINES, text: MOCK_RECOGNIZED_TEXT }],
  text: MOCK_RECOGNIZED_TEXT,
};

jest.mock('react-native-vision-camera', () => {
  const React = require('react');
  const { View } = require('react-native');

  const MockCamera = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({
      takeSnapshot: jest.fn(async () => ({
        width: 1280,
        height: 720,
        saveToTemporaryFileAsync: jest.fn(async () => '/tmp/mock-snapshot.jpg'),
      })),
    }));

    return React.createElement(View, props);
  });

  return {
    Camera: MockCamera,
    useCameraPermission: () => ({
      canRequestPermission: false,
      hasPermission: true,
      requestPermission: jest.fn(async () => true),
      status: 'authorized',
    }),
    useCameraDevice: () => ({ id: 'mock-back-camera' }),
    usePhotoOutput: () => ({
      capturePhoto: jest.fn(async () => ({
        dispose: jest.fn(),
        height: 720,
        saveToTemporaryFileAsync: jest.fn(
          async () => '/tmp/mock-full-scorecard.jpg',
        ),
        width: 1280,
      })),
    }),
  };
});

jest.mock('@react-native-ml-kit/text-recognition', () => ({
  __esModule: true,
  default: {
    recognize: jest.fn(async () => global.__GOLF_LENS_MOCK_RECOGNITION__),
  },
}));
