import PropTypes from "prop-types";
import { EmptyState } from "../StateViews";

export default function TableEmpty({
    colSpan,
    icon,
    title,
    description = "Data akan ditampilkan di sini.",
    action = null,
}) {
    return (
        <tbody>
            <tr>
                <td colSpan={colSpan}>
                    <EmptyState icon={icon} title={title} description={description} action={action} />
                </td>
            </tr>
        </tbody>
    );
}

TableEmpty.propTypes = {
    colSpan: PropTypes.number.isRequired,
    icon: PropTypes.elementType,
    title: PropTypes.string,
    description: PropTypes.string,
    action: PropTypes.node,
};