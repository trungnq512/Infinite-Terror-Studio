import {
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  ChangeDetectionStrategy,
  signal,
  output
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as d3 from 'd3';

@Component({
  selector: 'app-codex-graph',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './codex-graph.component.html',
  styles: [`
    :host {
      display: block;
      width: 100%;
    }
  `]
})
export class CodexGraphComponent implements OnChanges, OnDestroy {
  @Input() entries: any[] = [];
  @Input() selectedEntry: any | null = null;
  @Input() graphData: any | null = null;
  @Input() height: number = 550;
  @Input() compact: boolean = false;
  
  nodeSelected = output<any>();

  @ViewChild('svgContainer', { static: true }) svgContainer!: ElementRef<HTMLDivElement>;
  @ViewChild('svgEl', { static: true }) svgEl!: ElementRef<SVGSVGElement>;

  hoveredNode = signal<any | null>(null);

  private simulation: any = null;
  private zoom: any = null;
  private svg: any = null;
  private g: any = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['entries'] || changes['selectedEntry'] || changes['graphData'] || changes['height'] || changes['compact']) {
      // Delay slightly if needed to ensure dimensions are measured correctly
      setTimeout(() => this.renderGraph(), 10);
    }
  }

  ngOnDestroy(): void {
    if (this.simulation) {
      this.simulation.stop();
    }
  }

  resetZoom(): void {
    if (!this.svg || !this.zoom) return;
    this.svg.transition().duration(750).call(
      this.zoom.transform,
      d3.zoomIdentity
    );
  }

  private renderGraph(): void {
    if (!this.svgEl || !this.svgContainer) return;

    const container = this.svgContainer.nativeElement;
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 550;

    const svg = d3.select(this.svgEl.nativeElement);
    svg.selectAll('*').remove();
    this.svg = svg;

    // Add defs for glow / markers
    const defs = svg.append('defs');
    defs.append('marker')
      .attr('id', 'arrow')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 22)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', 'var(--border)');

    const g = svg.append('g');
    this.g = g;

    // Setup zoom
    const zoom = d3.zoom()
      .scaleExtent([0.2, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });
    this.zoom = zoom;
    svg.call(zoom);

    if ((!this.entries || this.entries.length === 0) && (!this.graphData || !this.graphData.nodes || this.graphData.nodes.length === 0)) {
      svg.append('text')
        .attr('x', width / 2)
        .attr('y', height / 2)
        .attr('text-anchor', 'middle')
        .attr('fill', 'var(--muted)')
        .attr('font-size', '14px')
        .text('Chưa có dữ liệu Codex để vẽ đồ thị quan hệ.');
      return;
    }

    // Build nodes & links
    let nodes: any[] = [];
    let links: any[] = [];

    if (this.graphData && this.graphData.nodes && this.graphData.nodes.length > 0) {
      nodes = this.graphData.nodes.map((n: any) => ({
        ...n,
        x: width / 2 + (Math.random() - 0.5) * 100,
        y: height / 2 + (Math.random() - 0.5) * 100
      }));
      links = (this.graphData.edges || []).map((e: any) => ({
        source: e.source,
        target: e.target,
        type: e.relationship || e.type
      }));
    } else {
      nodes = this.entries.map((e) => ({
        id: e.id || e.name,
        name: e.name,
        title: e.title || e.name,
        kind: e.kind || 'lore',
        description: e.description || '',
        tags: e.tags || [],
        x: width / 2 + (Math.random() - 0.5) * 100,
        y: height / 2 + (Math.random() - 0.5) * 100
      }));

      const nodeMap = new Map(nodes.map(n => [n.id, n]));
      const linkSet = new Set<string>();

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];

          let connected = false;
          let linkType = 'tag';

          const commonTags = a.tags.filter((t: string) => b.tags.includes(t));
          if (commonTags.length > 0) {
            connected = true;
            linkType = `Tag: #${commonTags[0]}`;
          } else {
            const aDesc = a.description.toLowerCase();
            const bDesc = b.description.toLowerCase();
            if (aDesc.includes(b.name.toLowerCase()) || bDesc.includes(a.name.toLowerCase())) {
              connected = true;
              linkType = 'Liên kết nội dung';
            }
          }

          if (connected) {
            const key = [a.id, b.id].sort().join('--');
            if (!linkSet.has(key)) {
              linkSet.add(key);
              links.push({ source: a.id, target: b.id, type: linkType });
            }
          }
        }
      }
    }

    // Color mapper by kind
    const getColor = (kind: string) => {
      switch (kind) {
        case 'npc': return '#a855f7'; // purple
        case 'item': return '#10b981'; // emerald
        case 'quest': return '#f59e0b'; // amber
        case 'location': return '#3b82f6'; // blue
        case 'lore': return '#06b6d4'; // cyan
        case 'skill': return '#eab308'; // yellow
        case 'god_system': return '#f43f5e'; // rose
        case 'status':
        case 'buff_temporary': return '#ec4899'; // pink
        default: return '#94a3b8'; // slate
      }
    };

    // Simulation
    const simulation = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(links).id((d: any) => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-220))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(40));

    this.simulation = simulation;

    // Draw links
    const link = g.append('g')
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke', 'var(--border)')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', 1.5);

    // Draw node groups
    const dragBehavior = d3.drag<SVGGElement, any>()
      .on('start', (event, d: any) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d: any) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event, d: any) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    const node = g.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .call(dragBehavior as any)
      .on('click', (event, d: any) => {
        event.stopPropagation();
        this.nodeSelected.emit(d);
      })
      .on('mouseenter', (event, d: any) => {
        this.hoveredNode.set(d);
      })
      .on('mouseleave', () => {
        this.hoveredNode.set(null);
      });

    // Node circles
    node.append('circle')
      .attr('r', 18)
      .attr('fill', (d: any) => getColor(d.kind))
      .attr('stroke', (d: any) => this.selectedEntry?.id === d.id ? '#ffffff' : 'var(--border)')
      .attr('stroke-width', (d: any) => this.selectedEntry?.id === d.id ? 3 : 1.5)
      .attr('class', 'transition-all cursor-pointer hover:scale-110');

    // Node Icons/Emoji
    node.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '0.35em')
      .attr('font-size', '12px')
      .attr('pointer-events', 'none')
      .text((d: any) => {
        switch (d.kind) {
          case 'npc': return '👤';
          case 'item': return '📦';
          case 'quest': return '🎯';
          case 'location': return '📍';
          case 'lore': return '📜';
          case 'skill': return '⚡';
          case 'god_system': return '👁️';
          case 'status':
          case 'buff_temporary': return '✨';
          default: return '📖';
        }
      });

    // Node labels
    node.append('text')
      .attr('x', 0)
      .attr('y', 28)
      .attr('text-anchor', 'middle')
      .attr('fill', 'var(--foreground)')
      .attr('font-size', '11px')
      .attr('font-weight', '500')
      .attr('class', 'pointer-events-none drop-shadow-sm')
      .text((d: any) => d.name.length > 16 ? d.name.substring(0, 14) + '...' : d.name);

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node.attr('transform', (d: any) => `translate(${d.x}, ${d.y})`);
    });
  }
}
