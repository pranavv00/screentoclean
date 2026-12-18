/** Square app mark rendered by next/og for icons. Full-bleed so it also works as a maskable icon. */
export function BrandMark({ size }: { size: number }) {
  const stroke = Math.round(size * 0.07);
  const box = Math.round(size * 0.44);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #7c5cff 0%, #6746e8 55%, #4b2fc9 100%)",
      }}
    >
      <div
        style={{
          width: box,
          height: box,
          border: `${stroke}px solid white`,
          borderRadius: Math.round(size * 0.1),
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ width: Math.round(box * 0.32), height: Math.round(box * 0.32), borderRadius: 999, background: "white" }} />
      </div>
    </div>
  );
}
