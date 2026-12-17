import type { ReactNode } from "react";
import { Body, Head, Html, Img, Preview } from "@react-email/components";

const font = "Arial, Helvetica, sans-serif";

/** Inline logo. The send path attaches public/brand/bvns-logo.jpg as cid:bvns-logo. */
export const ADMIN_SIGN_IN_LOGO_CID = "bvns-logo";

export default function AdminSignInCodeEmail({
  code = "482916",
  customer = false,
  logoSrc = `cid:${ADMIN_SIGN_IN_LOGO_CID}`,
}: {
  code?: string;
  customer?: boolean;
  logoSrc?: string;
}) {
  const digits = code.replace(/\s/g, "");

  return (
    <Html lang="en">
      <Head>
        <meta httpEquiv="Content-Type" content="text/html; charset=UTF-8" />
        <meta name="color-scheme" content="light" />
        <meta name="supported-color-schemes" content="light" />
      </Head>
      <Preview>{`Your BVNS verification code is ${code}. It expires in 10 minutes.`}</Preview>
      <Body style={{ margin: 0, padding: 0, width: "100%", backgroundColor: "#ffffff" }}>
        <table
          role="presentation"
          width="100%"
          cellPadding={0}
          cellSpacing={0}
          border={0}
          style={{ width: "100%", margin: 0, backgroundColor: "#ffffff", borderCollapse: "collapse" }}
        >
          <tbody>
            <tr>
              <td height={8} style={{ height: "8px", backgroundColor: "#E10600", fontSize: 0, lineHeight: 0 }}>
                &nbsp;
              </td>
            </tr>
            <tr>
              <td style={{ backgroundColor: "#ffffff" }}>
                <Inset>
                  <td style={{ padding: "32px 0 28px" }}>
                    <Img
                      src={logoSrc}
                      alt="BVNS Shop Without Borders"
                      width={146}
                      height={52}
                      style={{ display: "block", border: 0, outline: "none", height: "52px", width: "146px" }}
                    />
                  </td>
                </Inset>
              </td>
            </tr>
            <tr>
              <td height={4} style={{ height: "4px", backgroundColor: "#0E7A3B", fontSize: 0, lineHeight: 0 }}>
                &nbsp;
              </td>
            </tr>
            <tr>
              <td>
                <Inset>
                  <td style={{ padding: "40px 0 28px", fontFamily: font }}>
                    <p
                      style={{
                        margin: 0,
                        fontSize: "12px",
                        lineHeight: "16px",
                        letterSpacing: "0.16em",
                        fontWeight: 700,
                        color: "#0E7A3B",
                        textTransform: "uppercase",
                      }}
                    >
                      {customer ? "BVNS Kenya" : "Shop desk"}
                    </p>
                    <h1
                      style={{
                        margin: "12px 0 0",
                        fontFamily: font,
                        fontSize: "32px",
                        lineHeight: "38px",
                        fontWeight: 700,
                        color: "#151321",
                      }}
                    >
                      {customer ? "Verify your email" : "Your sign-in code"}
                    </h1>
                    <p style={{ margin: "16px 0 0", fontFamily: font, fontSize: "16px", lineHeight: "26px", color: "#3F3F4B" }}>
                      Enter this code to finish signing in. It expires in 10 minutes and works only once.
                    </p>
                  </td>
                </Inset>
              </td>
            </tr>
            <tr>
              <td style={{ backgroundColor: "#F3F7F4", padding: "28px 0 32px" }}>
                <Inset>
                  <td style={{ fontFamily: font }}>
                    <p
                      style={{
                        margin: "0 0 16px",
                        fontSize: "12px",
                        lineHeight: "16px",
                        letterSpacing: "0.14em",
                        fontWeight: 700,
                        color: "#0A5C2C",
                        textTransform: "uppercase",
                      }}
                    >
                      Verification code
                    </p>
                    <span
                      dir="ltr"
                      style={{
                        display: "inline-block",
                        padding: "10px 14px 10px 19px",
                        backgroundColor: "#ffffff",
                        border: "1px solid #D7E5DC",
                        borderRadius: "8px",
                        fontFamily: "Consolas, monospace",
                        fontSize: "30px",
                        lineHeight: "38px",
                        color: "#151321",
                        letterSpacing: "5px",
                        whiteSpace: "nowrap",
                        userSelect: "all",
                        WebkitUserSelect: "all",
                      }}
                    >{digits}</span>
                    <p style={{ margin: "14px 0 0", fontSize: "14px", lineHeight: "21px", color: "#3F3F4B" }}>
                      Select the six digits to copy them, then paste them into BVNS.
                    </p>
                  </td>
                </Inset>
              </td>
            </tr>
            <tr>
              <td>
                <Inset>
                  <td style={{ padding: "28px 0 40px", fontFamily: font, fontSize: "14px", lineHeight: "22px", color: "#6B6B7A" }}>
                    Never share this code. If you did not request this code, ignore this email.
                  </td>
                </Inset>
              </td>
            </tr>
            <tr>
              <td style={{ backgroundColor: "#083D22" }}>
                <Inset>
                  <td style={{ padding: "28px 0", fontFamily: font }}>
                    <p style={{ margin: 0, fontSize: "15px", lineHeight: "20px", fontWeight: 700, color: "#ffffff" }}>BVNS Dropshipping</p>
                    <p style={{ margin: "6px 0 0", fontSize: "13px", lineHeight: "20px", color: "#E7F6EE" }}>Shop Without Borders &middot; Kenya</p>
                  </td>
                </Inset>
              </td>
            </tr>
          </tbody>
        </table>
      </Body>
    </Html>
  );
}

function Inset({ children }: { children: ReactNode }) {
  return (
    <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} border={0} style={{ width: "100%", borderCollapse: "collapse" }}>
      <tbody>
        <tr>
          <td width="7%" style={{ width: "7%", fontSize: 0, lineHeight: 0 }}>
            &nbsp;
          </td>
          {children}
          <td width="7%" style={{ width: "7%", fontSize: 0, lineHeight: 0 }}>
            &nbsp;
          </td>
        </tr>
      </tbody>
    </table>
  );
}
