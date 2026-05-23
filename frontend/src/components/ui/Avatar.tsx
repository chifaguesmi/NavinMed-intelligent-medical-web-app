interface AvatarProps {
    src?: string | null;
    name?: string;
    size?: "sm" | "md";
    active?: boolean;
}

export default function Avatar({ src, name, size = "md", active }: AvatarProps) {
    const dim = size === "sm" ? "w-9 h-9" : "w-10 h-10";

    return (
        <div className={`${dim} rounded-full overflow-hidden flex items-center justify-center flex-shrink-0
      ${active ? "bg-navin-primary" : "bg-navin-light border border-slate-200"}`}>
            {src ? (
                <img src={src} alt={name ?? ""} className="w-full h-full object-cover"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
            ) : (
                <span className={`text-xs font-bold ${active ? "text-white" : "text-navin-primary"}`}>
                    {name ? name.charAt(0).toUpperCase() : "?"}
                </span>
            )}
        </div>
    );
}