export default function Heading({
    title,
    description,
}: {
    title: string;
    description?: string;
}) {
    return (
        <div className="mb-8 space-y-1">
            <h2 className="text-h1 text-foreground">{title}</h2>
            {description && (
                <p className="text-body text-muted-foreground">{description}</p>
            )}
        </div>
    );
}
