export default {
  editor: {
    label: { en: 'Zone Drawer' },
  },
  properties: {
    // ── Settings ──────────────────────────────────────────────────────────────
    mapId: {
      label: { en: 'Map ID (for Advanced Markers)' },
      type: 'Text',
      section: 'settings',
      bindable: true,
      defaultValue: '',
      /* wwEditor:start */
      propertyHelp: {
        tooltip: 'Optional. Create a Map ID in Google Cloud Console to enable AdvancedMarkerElement (removes the deprecation warning for markers). Leave blank to use the legacy Marker.',
      },
      /* wwEditor:end */
    },
    googleMapsApiKey: {
      label: { en: 'Google Maps API Key' },
      type: 'Text',
      section: 'settings',
      bindable: true,
      defaultValue: '',
      /* wwEditor:start */
      bindingValidation: {
        type: 'string',
        tooltip: 'Your Google Maps JavaScript API key from console.cloud.google.com',
      },
      propertyHelp: {
        tooltip: 'Required. Obtain from Google Cloud Console with the Maps JavaScript API enabled.',
      },
      /* wwEditor:end */
    },
    mapCenterLat: {
      label: { en: 'Default Center Latitude' },
      type: 'Number',
      section: 'settings',
      bindable: true,
      defaultValue: -28.0,
      /* wwEditor:start */
      bindingValidation: {
        type: 'number',
        tooltip: 'Latitude for the initial map center (−90 to 90)',
      },
      /* wwEditor:end */
    },
    mapCenterLng: {
      label: { en: 'Default Center Longitude' },
      type: 'Number',
      section: 'settings',
      bindable: true,
      defaultValue: 153.4,
      /* wwEditor:start */
      bindingValidation: {
        type: 'number',
        tooltip: 'Longitude for the initial map center (−180 to 180)',
      },
      /* wwEditor:end */
    },
    mapZoom: {
      label: { en: 'Default Zoom Level' },
      type: 'Number',
      section: 'settings',
      bindable: true,
      defaultValue: 10,
      /* wwEditor:start */
      bindingValidation: {
        type: 'number',
        tooltip: 'Initial zoom level (1–20)',
      },
      /* wwEditor:end */
    },
    drawButtonText: {
      label: { en: 'Draw Button Text' },
      type: 'Text',
      section: 'settings',
      bindable: true,
      defaultValue: 'Draw Polygon',
    },
    finishButtonText: {
      label: { en: 'Finish Button Text' },
      type: 'Text',
      section: 'settings',
      bindable: true,
      defaultValue: 'Finish Polygon',
    },
    deleteButtonText: {
      label: { en: 'Delete Button Text' },
      type: 'Text',
      section: 'settings',
      bindable: true,
      defaultValue: 'Delete',
    },

    // ── Style ─────────────────────────────────────────────────────────────────
    polygonFillColor: {
      label: { en: 'Polygon Fill Color' },
      type: 'Color',
      section: 'style',
      bindable: true,
      defaultValue: '#4285F4',
    },
    polygonStrokeColor: {
      label: { en: 'Polygon Stroke Color' },
      type: 'Color',
      section: 'style',
      bindable: true,
      defaultValue: '#1a73e8',
    },
    polygonFillOpacity: {
      label: { en: 'Polygon Fill Opacity' },
      type: 'Number',
      section: 'style',
      bindable: true,
      defaultValue: 0.35,
      /* wwEditor:start */
      bindingValidation: {
        type: 'number',
        tooltip: 'Value between 0 (transparent) and 1 (opaque)',
      },
      /* wwEditor:end */
    },
    activeButtonBg: {
      label: { en: 'Active Button Background' },
      type: 'Color',
      section: 'style',
      bindable: true,
      defaultValue: '#1a73e8',
    },
    activeButtonTextColor: {
      label: { en: 'Active Button Text Color' },
      type: 'Color',
      section: 'style',
      bindable: true,
      defaultValue: '#ffffff',
    },
    buttonBorderRadius: {
      label: { en: 'Button Border Radius' },
      type: 'Text',
      section: 'style',
      bindable: true,
      defaultValue: '8px',
    },
    buttonFontSize: {
      label: { en: 'Button Font Size' },
      type: 'Text',
      section: 'style',
      bindable: true,
      defaultValue: '14px',
    },
    toolbarBg: {
      label: { en: 'Toolbar Background' },
      type: 'Color',
      section: 'style',
      bindable: true,
      defaultValue: '#ffffff',
    },
    statusBarBg: {
      label: { en: 'Status Bar Background' },
      type: 'Color',
      section: 'style',
      bindable: true,
      defaultValue: '#ffffff',
    },
    statusTextColor: {
      label: { en: 'Status Text Color' },
      type: 'Color',
      section: 'style',
      bindable: true,
      defaultValue: '#333333',
    },
  },
  triggerEvents: [
    {
      name: 'polygonComplete',
      label: { en: 'On Polygon Complete' },
      event: {
        geoJson: {},
        coordinates: {},
        vertexCount: {},
      },
      default: true,
    },
    {
      name: 'polygonUpdated',
      label: { en: 'On Polygon Updated (vertex dragged)' },
      event: {
        geoJson: {},
        coordinates: {},
        vertexCount: {},
      },
    },
    {
      name: 'polygonDeleted',
      label: { en: 'On Polygon Deleted' },
      event: {},
    },
    {
      name: 'drawingStarted',
      label: { en: 'On Drawing Started' },
      event: {},
    },
    {
      name: 'drawingCancelled',
      label: { en: 'On Drawing Cancelled' },
      event: {},
    },
  ],
};
