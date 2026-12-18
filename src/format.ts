const nf = new Intl.NumberFormat("en-US");

export const fmt = (n: number) => nf.format(n);
export const fmtMiles = (mi: number) => (mi < 1 ? "<1 mi" : `${nf.format(Math.round(mi))} mi`);
