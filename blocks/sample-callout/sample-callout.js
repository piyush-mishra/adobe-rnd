export default function decorate(block) {
  const row = block.querySelector(':scope > div');
  const [content, action] = row ? [...row.children] : [];

  content?.classList.add('sample-callout-content');
  action?.classList.add('sample-callout-action');

  const link = block.querySelector('a');
  if (link) {
    link.classList.add('button');
  }
}
