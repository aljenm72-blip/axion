export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="flex-1">
        <section className="container mx-auto px-4 py-16">
          <div className="mx-auto max-w-4xl text-center">
            <div className="fade-in mb-20" style={{ animationDuration: "1s" }}>
              <h1 className="mb-6 text-5xl font-weight-light tracking-tight font-heading">
                The Global Zero-Access
              </h1>
              <h1 className="mb-6 text-5xl font-weight-light tracking-tight font-heading">
                Registry For AI Creations
              </h1>
              <h1 className="mb-6 text-5xl font-weight-light tracking-tight font-heading">
                & Digital Assets
              </h1>
            </div>
            <p
              className="mb-20 text-xl text-muted-foreground font-heading opacity-60 fade-in"
              style={{ animationDuration: "1.5s" }}
            >
              Your creations and ideas deserve real protection. Verify your AI
              creations and digital work without exposing your files. A
              Zero-Access Vault that protects your originality, not your data.
            </p>
            <div
              className="fade-in flex justify-center gap-4"
              style={{ animationDuration: "2s" }}
            >
              <a
                href="/auth/login"
                className="rounded-lg bg-foreground px-6 py-3 text-background transition-colors hover:bg-foreground/90"
              >
                Sign In
              </a>
              <a
                href="/auth/register"
                className="rounded-lg border border-foreground/20 px-6 py-3 transition-colors hover:bg-foreground/5"
              >
                Get Started
              </a>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

