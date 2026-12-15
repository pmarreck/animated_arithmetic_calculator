{
  description = "Verify the Math Pop! Pages distribution";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/c555305170f8bdcc9d420912c04cdf3d6d61d08c";
  outputs = { nixpkgs, ... }:
    let pkgs = nixpkgs.legacyPackages.x86_64-linux;
    in {
      packages.x86_64-linux.node = pkgs.nodejs;
      checks.x86_64-linux.site = pkgs.runCommand "verify-math-pop" {} ''
        cd ${./.}
        sha256sum -c SHA256SUMS
        ${pkgs.nodejs}/bin/node verify.mjs docs
        touch "$out"
      '';
    };
}
