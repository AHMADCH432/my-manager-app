// Simple analytics tracker
const ANALYTICS_ENABLED = true;

export const trackEvent = (eventName: string, properties?: any) => {
  if (!ANALYTICS_ENABLED) return;
  
  console.log(`[Analytics] Event: ${eventName}`, properties || '');
  
  // Example for Google Analytics (if ID was provided)
  // if (window.gtag) {
  //   window.gtag('event', eventName, properties);
  // }
};

export const trackPageView = (path: string) => {
  if (!ANALYTICS_ENABLED) return;
  
  console.log(`[Analytics] Page View: ${path}`);
  
  // Example for Google Analytics
  // if (window.gtag) {
  //   window.gtag('config', 'GA_MEASUREMENT_ID', {
  //     page_path: path,
  //   });
  // }
};
