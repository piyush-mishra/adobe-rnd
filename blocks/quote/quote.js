export default function decorate(block) {
  const [text, attribution] = block.children;
  if (!text) return;

  const figure = document.createElement('figure');
  const quote = document.createElement('blockquote');
  quote.append(text);
  figure.append(quote);

  if (attribution) {
    const caption = document.createElement('figcaption');
    caption.append(attribution);
    figure.append(caption);
  }

  block.prepend(figure);
}
