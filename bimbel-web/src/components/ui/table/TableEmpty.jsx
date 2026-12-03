import PropTypes from "prop-types";
import { Inbox } from "lucide-react";

export default function TableEmpty({
    colSpan,
    icon: Icon = Inbox,
    title = "Belum ada data",
    description = "Data akan ditampilkan di sini.",
    action = null,
}) {
    return (
        <tbody>
            <tr>
                <td
                    colSpan={colSpan}
                    className="px-6 py-16"
                >
                    <div className="flex flex-col items-center justify-center">

                        <div className="rounded-full bg-slate-100 p-4">
                            <Icon
                                size={32}
                                className="text-slate-400"
                            />
                        </div>

                        <h3 className="mt-4 text-base font-semibold text-slate-800">
                            {title}
                        </h3>

                        <p className="mt-1.5 max-w-md text-center text-sm text-slate-500">
                            {description}
                        </p>

                        {action && (
                            <div className="mt-6">
                                {action}
                            </div>
                        )}

                    </div>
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