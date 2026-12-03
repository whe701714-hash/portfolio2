import { vibeProjects } from './vibe-projects.js?v=two-projects';

export function renderVibeProjects(grid) {
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  for (const project of vibeProjects) {
    const card = element(project.url ? 'a' : 'article', 'vibe-card');
    card.dataset.project = project.id;
    if (project.url) {
      card.href = project.url;
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
    }
    const frame = element('div', 'vibe-cover-frame');
    if (project.cover) {
      const image = element('img', 'vibe-cover');
      image.src = project.cover;
      image.alt = project.title + ' 网站截图';
      image.loading = 'lazy';
      image.decoding = 'async';
      frame.append(image);
    } else {
      frame.classList.add('vibe-cover-placeholder');
      frame.setAttribute('aria-hidden', 'true');
      frame.textContent = '✳';
    }
    const info = element('div', 'vibe-card-info');
    info.append(element('h3', '', project.title));
    if (project.description) info.append(element('p', '', project.description));
    if (project.tags.length) {
      const tags = element('div', 'vibe-tags');
      for (const tag of project.tags) tags.append(element('span', '', tag));
      info.append(tags);
    }
    card.append(frame, info);
    if (project.url) {
      const arrow = element('span', 'vibe-project-arrow', '↗');
      arrow.setAttribute('aria-hidden', 'true');
      card.append(arrow);
    }
    grid.append(card);
  }
}
