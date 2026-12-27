// Regroupe les entrées CONSÉCUTIVES qui pointent vers la même organisation
// (même `_id`), dans l'ordre manuel du Studio : deux postes chez 50a qui se
// suivent forment un groupe, mais un poste ailleurs entre les deux coupe le
// groupe. Une entrée sans organisation reste toujours seule.
export function groupByOrganisation<
  T extends { organisation: { _id: string } | null },
>(items: T[]): T[][] {
  const groups: T[][] = [];
  for (const item of items) {
    const last = groups.at(-1);
    const orgId = item.organisation?._id;
    if (last && orgId && last[0].organisation?._id === orgId) {
      last.push(item);
    } else {
      groups.push([item]);
    }
  }
  return groups;
}
