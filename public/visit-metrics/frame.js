// Only the consent controller invokes this frame. Its fixed URL and empty document
// keep form fields, invitation links and app navigation outside automatic measurement.
(() => {
  let configured = false;
  window.dataLayer = [];
  function gtag() { window.dataLayer.push(arguments); }

  window.recordVisit = function ({ stream, title, path }) {
    const page = { page_title: title, page_location: location.origin + path, page_referrer: '' };
    if (!configured) {
      configured = true;
      // Give automatic events the same safe document metadata as the first page view.
      history.replaceState(null, '', path);
      document.title = title;
      gtag('consent', 'default', {
        analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
      });
      gtag('set', {
        ...page, cookie_domain: 'none', cookie_prefix: 'cynoops',
        cookie_expires: 180 * 86400, cookie_update: false,
        allow_google_signals: false, allow_ad_personalization_signals: false,
      });
      gtag('js', new Date());
      gtag('config', stream);
      const tag = document.createElement('script');
      tag.async = true;
      tag.referrerPolicy = 'no-referrer';
      tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(stream);
      document.head.append(tag);
      return;
    }
    gtag('event', 'page_view', { ...page, send_to: stream });
  };
})();
