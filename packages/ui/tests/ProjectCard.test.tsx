import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ProjectCard } from '../src/components/ProjectCard.js';

const sampleProject = {
  id: 'my-project',
  name: 'My Project',
  description: 'A test project used by the dashboard tests.',
  createdAt: new Date(Date.now() - 3_600_000).toISOString(),
  updatedAt: new Date(Date.now() - 3_600_000).toISOString(),
  diagramCount: 3,
};

describe('ProjectCard', () => {
  it('renders project name and description', () => {
    render(<ProjectCard project={sampleProject} onOpen={vi.fn()} />);
    expect(screen.getByText('My Project')).toBeInTheDocument();
    expect(screen.getByText(/test project/i)).toBeInTheDocument();
  });

  it('renders pluralized diagram count', () => {
    render(<ProjectCard project={sampleProject} onOpen={vi.fn()} />);
    expect(screen.getByText('3 diagrams')).toBeInTheDocument();
  });

  it('renders singular diagram count for 1', () => {
    render(<ProjectCard project={{ ...sampleProject, diagramCount: 1 }} onOpen={vi.fn()} />);
    expect(screen.getByText('1 diagram')).toBeInTheDocument();
  });

  it('invokes onOpen with project id when clicked', () => {
    const onOpen = vi.fn();
    render(<ProjectCard project={sampleProject} onOpen={onOpen} />);
    fireEvent.click(screen.getByText('My Project'));
    expect(onOpen).toHaveBeenCalledWith('my-project');
  });

  it('formats recent updatedAt as relative time', () => {
    render(<ProjectCard project={sampleProject} onOpen={vi.fn()} />);
    // updatedAt was ~60 minutes ago
    expect(screen.getByText(/h ago/)).toBeInTheDocument();
  });
});
