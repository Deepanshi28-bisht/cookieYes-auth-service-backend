// Colour presets for the consent banner. LIGHT is also the default for a
// user who has never published colours. Every theme must have exactly the
// same sections and keys: the model and validator are built from LIGHT.
//
// Keep in step with client/src/data/colorThemes.js (the dashboard's copy).

const LIGHT = {
  notice: {
    background: '#ffffff',
    border: '#f4f4f4',
    title: '#212121',
    text: '#212121',
    acceptBackground: '#1863dc',
    acceptText: '#ffffff',
    acceptBorder: '#1863dc',
    rejectBackground: '#1863dc',
    rejectText: '#ffffff',
    rejectBorder: '#1863dc',
    customiseBackground: '#ffffff',
    customiseText: '#1863dc',
    customiseBorder: '#1863dc',
  },
  preference: {
    background: '#ffffff',
    border: '#f4f4f4',
    title: '#212121',
    text: '#212121',
    toggleOn: '#1863dc',
    toggleOff: '#d0d5d2',
    acceptBackground: '#1863dc',
    acceptText: '#ffffff',
    acceptBorder: '#1863dc',
    rejectBackground: '#ffffff',
    rejectText: '#1863dc',
    rejectBorder: '#1863dc',
    saveBackground: '#ffffff',
    saveText: '#1863dc',
    saveBorder: '#1863dc',
  },
  revisit: {
    background: '#0056a7',
    icon: '#ffffff',
  },
};

const DARK = {
  notice: {
    background: '#212121',
    border: '#3a3a3a',
    title: '#ffffff',
    text: '#e0e0e0',
    acceptBackground: '#1863dc',
    acceptText: '#ffffff',
    acceptBorder: '#1863dc',
    rejectBackground: '#1863dc',
    rejectText: '#ffffff',
    rejectBorder: '#1863dc',
    customiseBackground: '#212121',
    customiseText: '#ffffff',
    customiseBorder: '#ffffff',
  },
  preference: {
    background: '#212121',
    border: '#3a3a3a',
    title: '#ffffff',
    text: '#e0e0e0',
    toggleOn: '#1863dc',
    toggleOff: '#5c5c5c',
    acceptBackground: '#1863dc',
    acceptText: '#ffffff',
    acceptBorder: '#1863dc',
    rejectBackground: '#212121',
    rejectText: '#ffffff',
    rejectBorder: '#ffffff',
    saveBackground: '#212121',
    saveText: '#ffffff',
    saveBorder: '#ffffff',
  },
  revisit: {
    background: '#1863dc',
    icon: '#ffffff',
  },
};

// 'custom' means the owner edited colours by hand: no preset is applied.
const THEMES = ['light', 'dark', 'custom'];

module.exports = { LIGHT, DARK, THEMES };
