export type DateRank = {
  id: string;
  title: string;
  place: number;
  wins: number;
  appearances: number;
};
export const successRate = (wins: number, appearances: number) =>
  appearances ? Math.round((100 * wins) / appearances) + "%" : "—";
