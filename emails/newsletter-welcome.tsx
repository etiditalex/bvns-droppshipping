import type { ReactNode } from "react";
import { Body, Head, Html, Img, Preview } from "@react-email/components";

const font = "Arial, Helvetica, sans-serif";

export default function NewsletterWelcomeEmail({ logoSrc = "cid:bvns-logo" }: { logoSrc?: string }) {
  return (
    <Html lang="en">
      <Head>
        <meta httpEquiv="Content-Type" content="text/html; charset=UTF-8" />
        <meta name="color-scheme" content="light" />
        <meta name="supported-color-schemes" content="light" />
      </Head>
      <Preview>You&apos;re on the BVNS list. New Kenya drops, priced in KSh.</Preview>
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
                  <td style={{ padding: "40px 0 36px", fontFamily: font }}>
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
                      Newsletter
                    </p>
                    <h1 style={{ margin: "12px 0 0", fontFamily: font, fontSize: "32px", lineHeight: "38px", fontWeight: 700, color: "#151321" }}>
                      You&apos;re on the list
                    </h1>
                    <p style={{ margin: "16px 0 0", fontFamily: font, fontSize: "16px", lineHeight: "26px", color: "#3F3F4B" }}>
                      We&apos;ll email you when new drops land, priced in Kenya shillings. You joined from bvns.co.ke.
                    </p>
                  </td>
                </Inset>
              </td>
            </tr>
            <tr>
              <td style={{ backgroundColor: "#083D22" }}>
                <Inset>
                  <td style={{ padding: "28px 0", fontFamily: font }}>
                    <p style={{ margin: 0, fontSize: "15px", lineHeight: "20px", fontWeight: 700, color: "#ffffff" }}>BVNS Dropshipping</p>
                    <p style={{ margin: "6px 0 0", fontSize: "13px", lineHeight: "20px", color: "#E7F6EE" }}>Shop Without Borders · Kenya</p>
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
