import type { ExperienceItem, VaultGraphEdge, VaultGraphNode } from "../types";

export function buildVaultGraph(items: ExperienceItem[]) {
  const nodes: VaultGraphNode[] = [];
  const edges: VaultGraphEdge[] = [];
  const tagNodes = new Set<string>();

  for (const item of items) {
    nodes.push({
      id: item.id,
      label: item.title,
      type: item.type,
      weight: 2 + item.metrics.length
    });

    for (const tag of item.tags.slice(0, 5)) {
      const tagId = `tag-${tag.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
      if (!tagNodes.has(tagId)) {
        tagNodes.add(tagId);
        nodes.push({ id: tagId, label: tag, type: "custom", weight: 1 });
      }
      edges.push({ source: item.id, target: tagId, label: "tag" });
    }
  }

  return { nodes, edges };
}
