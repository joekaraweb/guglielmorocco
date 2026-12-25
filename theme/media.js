// Quale file di un video caricare: sul telefono, dove la copertina è piccola, la versione leggera; altrimenti quella in alta.
export const pickSrc=(src,sm,width,dpr=1)=>sm&&width*dpr<=720?sm:src;
