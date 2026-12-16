const previousLinks = JSON.parse(document.getElementById('shelf-main').dataset.previousLinks);
const home = new URL('games/', document.baseURI);

// Older bookmarks named a moment or a reel on the homepage.
function followPreviousLink() {
  const key = location.hash.slice(1);
  if (location.pathname.replace(/index\.html$/, '') !== home.pathname || !Object.hasOwn(previousLinks, key)) return false;
  const target = new URL(previousLinks[key], document.baseURI);
  target.search = location.search;
  if (target.pathname === home.pathname) {
    history.replaceState(history.state, '', target.href);
    return false;
  }
  location.replace(target.href);
  return true;
}

window.addEventListener('hashchange', followPreviousLink);
if (!followPreviousLink()) await import('./collection.js');
