import type { ReactNode } from "react";
import { Body, Head, Html, Img, Preview } from "@react-email/components";

const font = "Arial, Helvetica, sans-serif";

/** Inline logo. The send path attaches public/brand/bvns-logo.jpg as cid:bvns-logo. */
export const ADMIN_SIGN_IN_LOGO_CID = "bvns-logo";

export default function AdminSignInCodeEmail({
  code = "482916",
  copyUrl,
  customer = false,
  logoSrc = `cid:${ADMIN_SIGN_IN_LOGO_CID}`,
}: {
  code?: string;
  copyUrl?: string;
  customer?: boolean;
  logoSrc?: string;
}) {
  const digits = code.replace(/\s/g, "").split("");

  return (
    <Html lang="en">
      <Head>
        <meta httpEquiv="Content-Type" content="text/html; charset=UTF-8" />
        <meta name="color-scheme" content="light" />
        <meta name="supported-color-schemes" content="light" />
        <style>{`
          @media only screen and (max-width: 480px) {
            .digit-slot { padding-right: 6px !important; }
            .digit {
              width: 34px !important;
              font-size: 22px !important;
              line-height: 26px !important;
              padding: 10px 0 !important;
              border-radius: 8px !important;
            }
          }
        `}</style>
      </Head>
      <Preview>{`Your BVNS sign-in code is ${code}. It expires in 10 minutes.`}</Preview>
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
                      Code
                    </p>
                    <table role="presentation" cellPadding={0} cellSpacing={0} border={0} style={{ borderCollapse: "collapse" }}>
                      <tbody>
                        <tr>
                          {digits.map((digit, index) => (
                            <td
                              key={`${index}-${digit}`}
                              className={index < digits.length - 1 ? "digit-slot" : undefined}
                              style={{ padding: index < digits.length - 1 ? "0 10px 0 0" : 0 }}
                            >
                              <table role="presentation" cellPadding={0} cellSpacing={0} border={0} style={{ borderCollapse: "collapse" }}>
                                <tbody>
                                  <tr>
                                    <td
                                      align="center"
                                      valign="middle"
                                      className="digit"
                                      style={{
                                        width: "52px",
                                        backgroundColor: "#ffffff",
                                        border: "1px solid #D7E5DC",
                                        borderRadius: "12px",
                                        padding: "16px 0",
                                        fontFamily: "Consolas, 'Courier New', monospace",
                                        fontSize: "32px",
                                        lineHeight: "36px",
                                        fontWeight: 700,
                                        color: "#151321",
                                        textAlign: "center",
                                      }}
                                    >
                                      {digit}
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                    {copyUrl && (
                      <a
                        href={copyUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: "inline-block",
                          marginTop: "22px",
                          padding: "14px 32px",
                          backgroundColor: "#097a4c",
                          color: "#fff",
                          borderRadius: "30px",
                          textDecoration: "none",
                          fontWeight: 600,
                          fontSize: "16px",
                        }}
                      >
                        Copy code
                      </a>
                    )}
                  </td>
                </Inset>
              </td>
            </tr>
            <tr>
              <td>
                <Inset>
                  <td style={{ padding: "28px 0 40px", fontFamily: font, fontSize: "14px", lineHeight: "22px", color: "#6B6B7A" }}>
                    Never share this code or link. If you did not request this code, ignore this email.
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
