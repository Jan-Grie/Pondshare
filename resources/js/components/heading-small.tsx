export default function HeadingSmall({
    title,
    description,
}: {
    title: string;
    description?: string;
}) {
    return (
        <header className="space-y-1">
            <h3 className="text-h2 text-foreground">{title}</h3>
            {description && (
                <p className="text-body text-muted-foreground">{description}</p>
            )}
        </header>
    );
}
