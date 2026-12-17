import { $ } from './util.js';

export function pushLog(tag, text) {
  const ul = $('#logList');
  if (!ul) return;
  const li = document.createElement('li');
  li.innerHTML = `<em>${tag}</em>${text}`;
  ul.prepend(li);
  while (ul.children.length > 4) ul.lastElementChild.remove();
}
