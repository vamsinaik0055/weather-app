/**
 * Returns a consistent 501 response for endpoints whose database/auth logic
 * is scheduled for upcoming development phases (Phases 6-10).
 */
export function createNotImplementedHandler(featureName, phaseLabel) {
  return function notImplementedHandler(_req, res) {
    res.status(501).json({
      success: false,
      message: `${featureName} endpoint is scaffolded and will be activated in ${phaseLabel}.`,
    });
  };
}
