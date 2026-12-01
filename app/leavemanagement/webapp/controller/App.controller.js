sap.ui.define([
    "sap/ui/core/mvc/Controller"
], function (Controller) {

    "use strict";

    return Controller.extend(
        "hr.leavemanagement.controller.App", {

        onInit: function () {

            const oRouter =
                this.getOwnerComponent().getRouter();

            oRouter.attachRouteMatched(
                this.onRouteMatched,
                this
            );

        },

        onApplyLeavePress: function () {

            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteApplyLeave");

        },

        onDashboardPress: function () {

            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteDashboard");

        },

        onRouteMatched: function (oEvent) {

            const sRouteName =
                oEvent.getParameter("name");

            const oApplyTile =
                this.byId("applyLeaveTile");

            const oDashboardTile =
                this.byId("dashboardTile");

            // Remove previous selection

            oApplyTile.removeStyleClass("activeTile");

            oDashboardTile.removeStyleClass("activeTile");

            // Highlight current page

            if (sRouteName === "RouteDashboard") {

                oDashboardTile.addStyleClass("activeTile");

            } else if (sRouteName === "RouteApplyLeave") {

                oApplyTile.addStyleClass("activeTile");

            }

        },

        onExit: function () {

            this.getOwnerComponent()
                .getRouter()
                .detachRouteMatched(
                    this.onRouteMatched,
                    this
                );

        }

    });

});