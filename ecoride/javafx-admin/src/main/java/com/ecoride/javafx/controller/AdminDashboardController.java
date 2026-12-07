package com.ecoride.javafx.controller;

import com.ecoride.javafx.model.RideRow;
import com.ecoride.javafx.model.UserRow;
import com.ecoride.javafx.service.ApiClientService;
import com.fasterxml.jackson.databind.JsonNode;
import javafx.collections.FXCollections;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Scene;
import javafx.scene.control.*;
import javafx.scene.control.cell.PropertyValueFactory;
import javafx.scene.layout.*;
import javafx.stage.FileChooser;
import javafx.stage.Stage;

import java.io.File;
import java.nio.file.Files;

/**
 * JavaFX Desktop Admin Dashboard Controller built with Stage, Scene, BorderPane,
 * VBox, TableView, TextField, Button, Label, and Alert controls.
 */
public class AdminDashboardController {

    private final Stage stage;
    private final ApiClientService apiClient;
    private final String adminName;

    private final TableView<UserRow> usersTable = new TableView<>();
    private final TableView<RideRow> ridesTable = new TableView<>();
    private final Label kpiUsers = new Label("0");
    private final Label kpiActiveRides = new Label("0");
    private final Label kpiFuelSaved = new Label("0 L");
    private final Label kpiCo2Avoided = new Label("0 kg");
    private final TextArea reportPreview = new TextArea();

    public AdminDashboardController(Stage stage, ApiClientService apiClient, String adminName) {
        this.stage = stage;
        this.apiClient = apiClient;
        this.adminName = adminName;
    }

    public Scene buildScene(Runnable onLogout) {
        BorderPane root = new BorderPane();
        root.setStyle("-fx-background-color: #F4F6F4; -fx-font-family: 'SansSerif';");

        // Header Bar
        HBox topBar = new HBox(16);
        topBar.setPadding(new Insets(14, 20, 14, 20));
        topBar.setAlignment(Pos.CENTER_LEFT);
        topBar.setStyle("-fx-background-color: #113C2A;");

        Label title = new Label("EcoRide Admin Console · Signed in as " + adminName);
        title.setStyle("-fx-text-fill: #FFFFFF; -fx-font-size: 16px; -fx-font-weight: bold;");
        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);

        Button refreshAllBtn = new Button("Refresh Data");
        refreshAllBtn.setStyle("-fx-background-color: #1B7A4B; -fx-text-fill: #FFFFFF; -fx-font-weight: bold;");
        refreshAllBtn.setOnAction(e -> refreshData());

        Button logoutBtn = new Button("Log Out");
        logoutBtn.setStyle("-fx-background-color: #FFFFFF; -fx-text-fill: #113C2A;");
        logoutBtn.setOnAction(e -> onLogout.run());

        topBar.getChildren().addAll(title, spacer, refreshAllBtn, logoutBtn);
        root.setTop(topBar);

        // KPI Summary Strip
        HBox kpiRow = new HBox(14);
        kpiRow.setPadding(new Insets(16, 20, 8, 20));
        kpiRow.getChildren().addAll(
                buildKpiCard("Registered Users", kpiUsers),
                buildKpiCard("Active Rides", kpiActiveRides),
                buildKpiCard("Est. Fuel Saved", kpiFuelSaved),
                buildKpiCard("Est. CO2 Avoided", kpiCo2Avoided)
        );

        // TabPane for Users, Rides, and Reports
        TabPane tabs = new TabPane();
        tabs.setTabClosingPolicy(TabPane.TabClosingPolicy.UNAVAILABLE);
        tabs.getTabs().addAll(
                new Tab("User Management", buildUsersPane()),
                new Tab("Ride Management", buildRidesPane()),
                new Tab("Sustainability Reports", buildReportsPane())
        );

        VBox centerStack = new VBox(8, kpiRow, tabs);
        VBox.setVgrow(tabs, Priority.ALWAYS);
        root.setCenter(centerStack);

        refreshData();
        return new Scene(root, 1080, 680);
    }

    private VBox buildKpiCard(String caption, Label valueLabel) {
        VBox box = new VBox(4);
        box.setPadding(new Insets(14));
        box.setPrefWidth(250);
        box.setStyle("-fx-background-color: #FFFFFF; -fx-border-color: #DCE2DD; -fx-border-radius: 8; -fx-background-radius: 8;");
        Label cap = new Label(caption);
        cap.setStyle("-fx-text-fill: #54645B; -fx-font-size: 12px;");
        valueLabel.setStyle("-fx-text-fill: #113C2A; -fx-font-size: 22px; -fx-font-weight: bold;");
        box.getChildren().addAll(cap, valueLabel);
        return box;
    }

    @SuppressWarnings("unchecked")
    private VBox buildUsersPane() {
        TableColumn<UserRow, Long> idCol = new TableColumn<>("ID");
        idCol.setCellValueFactory(new PropertyValueFactory<>("userId"));
        TableColumn<UserRow, String> nameCol = new TableColumn<>("Full Name");
        nameCol.setCellValueFactory(new PropertyValueFactory<>("name"));
        TableColumn<UserRow, String> emailCol = new TableColumn<>("College Email");
        emailCol.setCellValueFactory(new PropertyValueFactory<>("email"));
        TableColumn<UserRow, String> roleCol = new TableColumn<>("Role");
        roleCol.setCellValueFactory(new PropertyValueFactory<>("role"));
        TableColumn<UserRow, String> deptCol = new TableColumn<>("Department");
        deptCol.setCellValueFactory(new PropertyValueFactory<>("department"));
        TableColumn<UserRow, Boolean> activeCol = new TableColumn<>("Active");
        activeCol.setCellValueFactory(new PropertyValueFactory<>("active"));

        usersTable.getColumns().setAll(idCol, nameCol, emailCol, roleCol, deptCol, activeCol);
        usersTable.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY_FLEX_LAST_COLUMN);

        Button toggleBtn = new Button("Toggle Active Status");
        toggleBtn.setStyle("-fx-background-color: #113C2A; -fx-text-fill: #FFFFFF;");
        toggleBtn.setOnAction(e -> {
            UserRow selected = usersTable.getSelectionModel().getSelectedItem();
            if (selected == null) {
                showAlert(Alert.AlertType.WARNING, "Selection Required", "Select a user row first.");
                return;
            }
            try {
                apiClient.setUserActive(selected.getUserId(), !selected.isActive());
                refreshData();
            } catch (Exception ex) {
                showAlert(Alert.AlertType.ERROR, "Update Failed", ex.getMessage());
            }
        });

        HBox toolbar = new HBox(10, toggleBtn);
        toolbar.setPadding(new Insets(10, 0, 0, 0));

        VBox box = new VBox(10, usersTable, toolbar);
        box.setPadding(new Insets(16));
        VBox.setVgrow(usersTable, Priority.ALWAYS);
        return box;
    }

    @SuppressWarnings("unchecked")
    private VBox buildRidesPane() {
        TableColumn<RideRow, Long> idCol = new TableColumn<>("Ride ID");
        idCol.setCellValueFactory(new PropertyValueFactory<>("rideId"));
        TableColumn<RideRow, String> driverCol = new TableColumn<>("Driver");
        driverCol.setCellValueFactory(new PropertyValueFactory<>("driverName"));
        TableColumn<RideRow, String> startCol = new TableColumn<>("Start Location");
        startCol.setCellValueFactory(new PropertyValueFactory<>("startLocation"));
        TableColumn<RideRow, String> destCol = new TableColumn<>("Destination");
        destCol.setCellValueFactory(new PropertyValueFactory<>("destination"));
        TableColumn<RideRow, String> dateCol = new TableColumn<>("Date");
        dateCol.setCellValueFactory(new PropertyValueFactory<>("rideDate"));
        TableColumn<RideRow, Integer> seatsCol = new TableColumn<>("Seats Left");
        seatsCol.setCellValueFactory(new PropertyValueFactory<>("availableSeats"));
        TableColumn<RideRow, String> statusCol = new TableColumn<>("Status");
        statusCol.setCellValueFactory(new PropertyValueFactory<>("status"));

        ridesTable.getColumns().setAll(idCol, driverCol, startCol, destCol, dateCol, seatsCol, statusCol);
        ridesTable.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY_FLEX_LAST_COLUMN);

        Button cancelRideBtn = new Button("Cancel Selected Ride");
        cancelRideBtn.setStyle("-fx-background-color: #B91C1C; -fx-text-fill: #FFFFFF;");
        cancelRideBtn.setOnAction(e -> {
            RideRow selected = ridesTable.getSelectionModel().getSelectedItem();
            if (selected == null) {
                showAlert(Alert.AlertType.WARNING, "Selection Required", "Select a ride row first.");
                return;
            }
            try {
                apiClient.cancelRide(selected.getRideId());
                refreshData();
            } catch (Exception ex) {
                showAlert(Alert.AlertType.ERROR, "Cancel Failed", ex.getMessage());
            }
        });

        VBox box = new VBox(10, ridesTable, new HBox(10, cancelRideBtn));
        box.setPadding(new Insets(16));
        VBox.setVgrow(ridesTable, Priority.ALWAYS);
        return box;
    }

    private VBox buildReportsPane() {
        reportPreview.setEditable(false);
        reportPreview.setStyle("-fx-font-family: 'Monospaced'; -fx-font-size: 12px;");

        Button exportBtn = new Button("Export Campus CSV Report");
        exportBtn.setStyle("-fx-background-color: #113C2A; -fx-text-fill: #FFFFFF;");
        exportBtn.setOnAction(e -> {
            try {
                String csv = apiClient.downloadCsvReport();
                FileChooser chooser = new FileChooser();
                chooser.setInitialFileName("ecoride-campus-report.csv");
                File target = chooser.showSaveDialog(stage);
                if (target != null) {
                    Files.writeString(target.toPath(), csv);
                    showAlert(Alert.AlertType.INFORMATION, "Export Complete", "Saved CSV report to " + target.getName());
                }
            } catch (Exception ex) {
                showAlert(Alert.AlertType.ERROR, "Export Failed", ex.getMessage());
            }
        });

        VBox box = new VBox(12, exportBtn, reportPreview);
        box.setPadding(new Insets(16));
        VBox.setVgrow(reportPreview, Priority.ALWAYS);
        return box;
    }

    private void refreshData() {
        try {
            usersTable.setItems(FXCollections.observableArrayList(apiClient.fetchUsers()));
            ridesTable.setItems(FXCollections.observableArrayList(apiClient.fetchAllRides()));
            JsonNode summary = apiClient.fetchAnalyticsSummary();
            kpiUsers.setText(String.valueOf(summary.path("totalUsers").asInt()));
            kpiActiveRides.setText(String.valueOf(summary.path("activeRides").asInt()));
            kpiFuelSaved.setText(summary.path("estimatedFuelSavedLitres").asDouble() + " L");
            kpiCo2Avoided.setText(summary.path("estimatedCo2AvoidedKg").asDouble() + " kg");
            reportPreview.setText(apiClient.downloadCsvReport());
        } catch (Exception ex) {
            showAlert(Alert.AlertType.ERROR, "API Connection Error", ex.getMessage());
        }
    }

    private void showAlert(Alert.AlertType type, String title, String content) {
        Alert alert = new Alert(type);
        alert.setTitle(title);
        alert.setHeaderText(null);
        alert.setContentText(content);
        alert.showAndWait();
    }
}
