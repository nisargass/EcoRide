package com.ecoride.javafx.application;

import com.ecoride.javafx.controller.AdminDashboardController;
import com.ecoride.javafx.service.ApiClientService;
import javafx.application.Application;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Scene;
import javafx.scene.control.*;
import javafx.scene.layout.VBox;
import javafx.stage.Stage;

/**
 * Standalone JavaFX Desktop Administrative Console connecting to the EcoRide Spring Boot REST API.
 */
public class EcoRideAdminApp extends Application {

    private final ApiClientService apiClient = new ApiClientService("http://localhost:8080");

    @Override
    public void start(Stage primaryStage) {
        primaryStage.setTitle("EcoRide Campus Mobility — Desktop Admin Console");
        showLoginScene(primaryStage);
        primaryStage.show();
    }

    private void showLoginScene(Stage stage) {
        Label heading = new Label("EcoRide Campus Admin");
        heading.setStyle("-fx-font-size: 20px; -fx-font-weight: bold; -fx-text-fill: #113C2A;");

        Label subtitle = new Label("Sign in with an administrator account to manage campus carpools.");
        subtitle.setStyle("-fx-text-fill: #54645B; -fx-font-size: 12px;");

        TextField emailField = new TextField("admin@campus.edu");
        emailField.setPromptText("Admin Email");

        PasswordField passwordField = new PasswordField();
        passwordField.setPromptText("Password");

        Label statusLabel = new Label();
        statusLabel.setStyle("-fx-text-fill: #B91C1C; -fx-font-size: 12px;");

        Button loginButton = new Button("Sign In to Console");
        loginButton.setMaxWidth(Double.MAX_VALUE);
        loginButton.setStyle("-fx-background-color: #113C2A; -fx-text-fill: #FFFFFF; -fx-font-weight: bold; -fx-padding: 10 16;");

        loginButton.setOnAction(e -> {
            try {
                String adminName = apiClient.loginAdmin(emailField.getText().trim(), passwordField.getText());
                AdminDashboardController dashboard = new AdminDashboardController(stage, apiClient, adminName);
                stage.setScene(dashboard.buildScene(() -> showLoginScene(stage)));
            } catch (Exception ex) {
                statusLabel.setText(ex.getMessage());
            }
        });

        VBox card = new VBox(12, heading, subtitle, new Label("Admin Email"), emailField,
                new Label("Password"), passwordField, loginButton, statusLabel);
        card.setPadding(new Insets(28));
        card.setMaxWidth(400);
        card.setStyle("-fx-background-color: #FFFFFF; -fx-border-color: #DCE2DD; -fx-border-radius: 10; -fx-background-radius: 10;");

        VBox wrapper = new VBox(card);
        wrapper.setAlignment(Pos.CENTER);
        wrapper.setPadding(new Insets(32));
        wrapper.setStyle("-fx-background-color: #F4F6F4;");

        stage.setScene(new Scene(wrapper, 540, 420));
    }

    public static void main(String[] args) {
        launch(args);
    }
}
