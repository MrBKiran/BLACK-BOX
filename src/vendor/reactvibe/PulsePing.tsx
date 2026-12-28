/* Based on PulsePing from ReactVibe (https://reactvibe.com), MIT licence.
   Kept: a dot whose gradient slowly turns through a list of colours. Changed: our colours, a plain CSS
   animation instead of two springs per dot (there can be thirty on screen), and a ring that opens outward. */
import './PulsePing.css';
export default function PulsePing({ size = 10, found = false, delay = 0 }: { size?: number; found?: boolean; delay?: number }) {
  return <span className="ping" data-found={found || undefined} style={{ width: size, height: size, ['--d' as string]: `${delay}s` }} aria-hidden="true"><i /><b /></span>;
}
