import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <Card className="gap-6 bg-surface/90 py-7 [--card-spacing:--spacing(7)] max-sm:[--card-spacing:--spacing(5)]">
      <CardHeader>
        <CardTitle className="text-[1.75rem] leading-tight font-bold tracking-[-0.03em]">
          <h1>{title}</h1>
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
      {footer ? (
        <CardFooter className="justify-center bg-transparent text-sm text-muted-foreground">{footer}</CardFooter>
      ) : null}
    </Card>
  );
}
