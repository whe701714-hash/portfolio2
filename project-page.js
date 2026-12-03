import { projects, asset } from './content.js';

const root = document.querySelector('#project-page');
const id = new URLSearchParams(location.search).get('id');
const project = projects.find(item => item.id === id);

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function image(index, label, lazy = false) {
  const node = element('img');
  node.src = asset(index);
  node.alt = label;
  if (lazy) node.loading = 'lazy';
  return node;
}

if (!project) {
  root.append(element('h1', '找不到这个项目'), element('p', '可从作品集重新打开项目。'));
} else {
  document.title = project.name + ' · 设计手记';
  const header = element('header');
  header.append(
    element('p', [project.category, project.year, ...project.tools].join(' · '), 'project-page-meta'),
    element('h1', project.name),
    element('p', project.summary, 'project-page-summary')
  );
  if (project.placeholder) header.append(element('p', '示例项目，设计过程为占位内容。', 'project-page-meta'));
  const cover = image(project.cover, project.name + ' 项目封面');
  cover.className = 'project-page-cover';
  const process = element('section', '', 'project-process');
  process.append(element('h2', '设计过程'));
  for (const stage of project.stages) {
    const section = element('section', '', 'project-stage');
    section.append(element('h3', stage.name), element('p', stage.summary), image(stage.image, stage.name + ' 示例', true));
    process.append(section);
  }
  root.append(header, cover, process);
  if (project.link) {
    const link = element('a', '查看项目链接 ↗', 'project-back');
    link.href = project.link;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    root.append(link);
  }
}
