import Image from "next/image";

export function Footer() {
  return (
    <footer className=" bg-background border-t border-foreground/10">
      <div className="container mx-auto px-4 py-8 ">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
        <Image src="/BrandLogo.png" alt="CAEXV" width={50} height={50} />
          <div className="text-md text-foreground/70">
          
          <span className="text-md font-weight-light text-foreground/70">© {new Date().getFullYear()} Zero-Access Registry. All rights reserved.</span>
          </div>
          <div className="flex gap-6 text-md text-foreground/70">
            <a
              href="#"
              className="transition-colors hover:text-foreground/80"
            >
              Privacy Policy
            </a>
            <a
              href="#"
              className="transition-colors hover:text-foreground/80"
            >
              Terms of Service
            </a>
            <a
              href="#"
              className="transition-colors hover:text-foreground/80"
            >
              Contact
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

